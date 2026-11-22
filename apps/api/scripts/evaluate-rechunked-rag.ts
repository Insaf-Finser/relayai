
import 'dotenv/config';

import { ConfigService } from '@nestjs/config';
import { AiService } from '../src/ai/ai.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { chunkText } from '../src/knowledge-base/document-chunker.js';
import { evaluationCases, isRelevantChunk } from './rag-evaluation.js';
import type { EvaluationCase } from './rag-evaluation.js';

type StoredEmbeddingRow = {
  id: string;
  documentTitle: string;
  chunkIndex: number;
  content: string;
  embedding: string;
};

type SearchChunk = {
  documentTitle: string;
  chunkIndex: number;
  content: string;
  embedding: number[];
};

type RankedChunk = {
  documentTitle: string;
  chunkIndex: number;
  content: string;
  distance: number;
};

const thresholds = [0.2, 0.25, 0.3, 0.31, 0.32, 0.35, 0.4];

function parseEmbedding(value: string): number[] {
  if (!value.startsWith('[') || !value.endsWith(']')) {
    throw new Error('Unexpected PostgreSQL vector format.');
  }

  const embedding = value
    .slice(1, -1)
    .split(',')
    .map((item) => Number(item.trim()));

  if (
    embedding.length !== 768 ||
    embedding.some((value) => !Number.isFinite(value))
  ) {
    throw new Error('A stored embedding is invalid or has the wrong dimension.');
  }

  return embedding;
}

function cosineDistance(
  left: number[],
  right: number[],
): number {
  if (left.length !== right.length) {
    throw new Error('Cannot compare embeddings with different dimensions.');
  }

  let dotProduct = 0;
  let leftMagnitude = 0;
  let rightMagnitude = 0;

  for (let index = 0; index < left.length; index++) {
    const leftValue = left[index]!;
    const rightValue = right[index]!;

    dotProduct += leftValue * rightValue;
    leftMagnitude += leftValue * leftValue;
    rightMagnitude += rightValue * rightValue;
  }

  const denominator = Math.sqrt(leftMagnitude * rightMagnitude);

  if (denominator === 0) {
    throw new Error('Cannot calculate cosine distance for a zero vector.');
  }

  return 1 - dotProduct / denominator;
}

function rankChunks(
  queryEmbedding: number[],
  chunks: SearchChunk[],
): RankedChunk[] {
  return chunks
    .map((chunk) => ({
        documentTitle: chunk.documentTitle,
        chunkIndex: chunk.chunkIndex,
        content: chunk.content,
        distance: cosineDistance(queryEmbedding, chunk.embedding),
    }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 5);
}

function evaluateVariant(
  chunks: SearchChunk[],
  queryEmbeddings: number[][],
) {
  const results = evaluationCases.map((testCase, index) => {
    const queryEmbedding = queryEmbeddings[index];

    if (!queryEmbedding) {
      throw new Error(`Missing query embedding at index ${index}.`);
    }

    return {
        question: testCase.question,
        expectedDocumentTitles: testCase.expectedDocumentTitles,
        expectedContentFragments: testCase.expectedContentFragments,
        topResults: rankChunks(queryEmbedding, chunks),
    };
  });

  const positiveCases = results.filter(
    (result) => result.expectedDocumentTitles.length > 0,
  );

  const negativeCases = results.filter(
    (result) => result.expectedDocumentTitles.length === 0,
  );

  const top1Hits = positiveCases.filter((result) => {
    const first = result.topResults[0];

    return first !== undefined && isRelevantChunk(first, result);
  }).length;

  const top5Hits = positiveCases.filter((result) =>
    result.topResults.some((chunk) => isRelevantChunk(chunk, result)),
  ).length;

  const thresholdStats = thresholds.map((threshold) => {
    let positiveHits = 0;
    let negativeFalseAcceptances = 0;
    let acceptedChunks = 0;
    let relevantAcceptedChunks = 0;

    for (const result of results) {
      const accepted = result.topResults.filter(
        (chunk) => chunk.distance <= threshold,
      );

      acceptedChunks += accepted.length;

      const relevantAccepted = accepted.filter((chunk) =>
        isRelevantChunk(chunk, result),
        );

      relevantAcceptedChunks += relevantAccepted.length;

      if (result.expectedDocumentTitles.length > 0) {
        if (relevantAccepted.length > 0) {
          positiveHits++;
        }
      } else if (accepted.length > 0) {
        negativeFalseAcceptances++;
      }
    }

    return {
      threshold,
      positiveHits,
      positiveCount: positiveCases.length,
      negativeFalseAcceptances,
      negativeCount: negativeCases.length,
      acceptedChunks,
      relevantAcceptedChunks,
    };
  });

  return {
    top1Hits,
    top5Hits,
    positiveCount: positiveCases.length,
    results,
    thresholdStats,
  };
}

function printSummary(
  label: string,
  summary: ReturnType<typeof evaluateVariant>,
) {
  console.log(`\n=== ${label} ===`);

  console.log(
    `Positive Top-1 Hit Rate: ${summary.top1Hits}/${summary.positiveCount} ` +
      `(${((summary.top1Hits / summary.positiveCount) * 100).toFixed(1)}%)`,
  );

  console.log(
    `Positive Top-5 Hit Rate: ${summary.top5Hits}/${summary.positiveCount} ` +
      `(${((summary.top5Hits / summary.positiveCount) * 100).toFixed(1)}%)`,
  );

  console.log('\nThreshold Comparison');

  for (const stats of summary.thresholdStats) {
    const positiveRate =
      (stats.positiveHits / stats.positiveCount) * 100;

    const falseRate =
      (stats.negativeFalseAcceptances / stats.negativeCount) * 100;

    const precision =
      stats.acceptedChunks > 0
        ? (
            (stats.relevantAcceptedChunks / stats.acceptedChunks) *
            100
          ).toFixed(1)
        : 'N/A';

    console.log(
      `Threshold ${stats.threshold.toFixed(2)} | ` +
        `Positive hit: ${positiveRate.toFixed(1)}% | ` +
        `Negative false acceptance: ${falseRate.toFixed(1)}% | ` +
        `Chunk precision: ${precision}% | ` +
        `Accepted chunks: ${stats.acceptedChunks}`,
    );
  }
}

function formatTopResult(
  result: RankedChunk | undefined,
  testCase: EvaluationCase,
): string {
  if (!result) {
    return 'No results';
  }

  const relevance = isRelevantChunk(result, testCase)
    ? 'RELEVANT'
    : 'NOT RELEVANT';

  return (
    `${result.documentTitle} (chunk ${result.chunkIndex}, ` +
    `distance ${result.distance.toFixed(4)}, ${relevance})`
  );
}

async function main() {
  const config = new ConfigService(process.env);
  const prisma = new PrismaService(config);
  const aiService = new AiService(config);

  try {
    await prisma.$connect();

    console.log('\n=== Re-chunked RAG Evaluation ===');

    // Read the original text for the document being re-chunked.
    const documents = await prisma.knowledgeDocument.findMany({
      where: { title: 'multi-chunk-test' },
      select: {
        id: true,
        title: true,
        extractedText: true,
      },
    });

    if (documents.length !== 1) {
      throw new Error(
        `Expected exactly one multi-chunk-test document; found ${documents.length}.`,
      );
    }

    const document = documents[0]!;

    // Read all existing chunks and their stored vectors.
    const storedRows = await prisma.$queryRaw<StoredEmbeddingRow[]>`
      SELECT
        kc."id",
        kd."title" AS "documentTitle",
        kc."chunkIndex",
        kc."content",
        kc."embedding"::text AS "embedding"
      FROM "KnowledgeChunk" kc
      INNER JOIN "KnowledgeDocument" kd
        ON kd."id" = kc."documentId"
      WHERE kc."embedding" IS NOT NULL
    `;

    const oldTargetChunks = storedRows.filter(
      (chunk) => chunk.documentTitle === document.title,
    );

    if (oldTargetChunks.length === 0) {
      throw new Error('No existing embedded chunks found for the target document.');
    }

    const baselineChunks: SearchChunk[] = storedRows.map((chunk) => ({
      documentTitle: chunk.documentTitle,
      chunkIndex: chunk.chunkIndex,
      content: chunk.content,
      embedding: parseEmbedding(chunk.embedding),
    }));

    // Calculate new chunks and generate their embeddings in memory.
    const newTextChunks = chunkText(document.extractedText);
    const newTargetChunks: SearchChunk[] = [];

    console.log(`\nOriginal stored chunks: ${oldTargetChunks.length}`);
    console.log(`New calculated chunks: ${newTextChunks.length}`);

    for (const [index, content] of newTextChunks.entries()) {
      console.log(`Generating embedding for new chunk ${index}...`);

      const embedding = await aiService.generateEmbedding(content);

      newTargetChunks.push({
        documentTitle: document.title,
        chunkIndex: index,
        content,
        embedding,
      });
    }

    // Replace only the target document's chunks in the in-memory experiment.
    const experimentalChunks = [
      ...baselineChunks.filter(
        (chunk) => chunk.documentTitle !== document.title,
      ),
      ...newTargetChunks,
    ];

    // Generate each question embedding once and reuse it for both variants.
    const queryEmbeddings: number[][] = [];

    for (const [index, testCase] of evaluationCases.entries()) {
      console.log(
        `Generating query embedding ${index + 1}/${evaluationCases.length}...`,
      );

      queryEmbeddings.push(
        await aiService.generateEmbedding(testCase.question),
      );
    }

    const baseline = evaluateVariant(baselineChunks, queryEmbeddings);
    const experimental = evaluateVariant(
      experimentalChunks,
      queryEmbeddings,
    );

    printSummary('BASELINE — Existing Stored Chunks', baseline);
    printSummary('EXPERIMENT — Newly Calculated Chunks', experimental);

    console.log('\n=== Top-1 Result Comparison ===');

    for (let index = 0; index < evaluationCases.length; index++) {
      const testCase = evaluationCases[index]!;
      const oldResult = baseline.results[index]!;
      const newResult = experimental.results[index]!;

      console.log(`\n${index + 1}. ${testCase.question}`);

      console.log(
        `   Baseline:    ${formatTopResult(
          oldResult.topResults[0],
          testCase,
        )}`,
      );

      console.log(
        `   Re-chunked:  ${formatTopResult(
          newResult.topResults[0],
          testCase,
        )}`,
      );
    }

    console.log(
      '\nEvaluation complete. No database records were modified.',
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('Re-chunked RAG evaluation failed:', error);
  process.exitCode = 1;
});
