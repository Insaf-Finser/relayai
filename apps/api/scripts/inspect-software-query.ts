
import 'dotenv/config';

import { ConfigService } from '@nestjs/config';
import { AiService } from '../src/ai/ai.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { chunkText } from '../src/knowledge-base/document-chunker.js';

type StoredEmbeddingRow = {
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

function parseEmbedding(value: string): number[] {
  const embedding = value
    .slice(1, -1)
    .split(',')
    .map((item) => Number(item.trim()));

  if (
    embedding.length !== 768 ||
    embedding.some((item) => !Number.isFinite(item))
  ) {
    throw new Error('A stored embedding is invalid.');
  }

  return embedding;
}

function cosineDistance(left: number[], right: number[]): number {
  let dotProduct = 0;
  let leftMagnitude = 0;
  let rightMagnitude = 0;

  for (let index = 0; index < left.length; index++) {
    const a = left[index]!;
    const b = right[index]!;

    dotProduct += a * b;
    leftMagnitude += a * a;
    rightMagnitude += b * b;
  }

  const denominator = Math.sqrt(leftMagnitude * rightMagnitude);

  if (denominator === 0) {
    throw new Error('Cannot compare a zero vector.');
  }

  return 1 - dotProduct / denominator;
}

function rankChunks(
  queryEmbedding: number[],
  chunks: SearchChunk[],
) {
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

function printRanking(
  label: string,
  results: ReturnType<typeof rankChunks>,
) {
  console.log(`\n=== ${label} — Top 5 ===`);

  if (results.length === 0) {
    console.log('No results.');
    return;
  }

  results.forEach((result, index) => {
    console.log(
      `${index + 1}. ${result.documentTitle} | ` +
        `chunk ${result.chunkIndex} | ` +
        `distance ${result.distance.toFixed(4)}`,
    );
    console.log(`   ${result.content.slice(0, 180).replace(/\n/g, ' ')}`);
  });
}

async function main() {
  const config = new ConfigService(process.env);
  const prisma = new PrismaService(config);
  const aiService = new AiService(config);

  try {
    await prisma.$connect();

    const documents = await prisma.knowledgeDocument.findMany({
      where: { title: 'multi-chunk-test' },
      select: {
        title: true,
        extractedText: true,
      },
    });

    if (documents.length !== 1) {
      throw new Error(
        `Expected one multi-chunk-test document; found ${documents.length}.`,
      );
    }

    const document = documents[0]!;

    const storedRows = await prisma.$queryRaw<StoredEmbeddingRow[]>`
      SELECT
        kd."title" AS "documentTitle",
        kc."chunkIndex",
        kc."content",
        kc."embedding"::text AS "embedding"
      FROM "KnowledgeChunk" kc
      INNER JOIN "KnowledgeDocument" kd
        ON kd."id" = kc."documentId"
      WHERE kc."embedding" IS NOT NULL
    `;

    const baselineChunks: SearchChunk[] = storedRows.map((row) => ({
      documentTitle: row.documentTitle,
      chunkIndex: row.chunkIndex,
      content: row.content,
      embedding: parseEmbedding(row.embedding),
    }));

    const oldTargetChunks = baselineChunks.filter(
      (chunk) => chunk.documentTitle === document.title,
    );

    if (oldTargetChunks.length === 0) {
      throw new Error('No existing embedded chunks found for the target document.');
    }

    const newTargetChunks: SearchChunk[] = [];

    const newTextChunks = chunkText(document.extractedText);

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

    const experimentalChunks = [
      ...baselineChunks.filter(
        (chunk) => chunk.documentTitle !== document.title,
      ),
      ...newTargetChunks,
    ];

    const question =
      'Are employees allowed to install unauthorized software on company devices?';

    console.log(`\nQuestion: ${question}`);
    console.log(`Production distance threshold: 0.30`);

    const queryEmbedding = await aiService.generateEmbedding(question);

    const baselineResults = rankChunks(queryEmbedding, baselineChunks);
    const experimentalResults = rankChunks(
      queryEmbedding,
      experimentalChunks,
    );

    printRanking('Existing stored chunks', baselineResults);
    printRanking('Newly calculated chunks', experimentalResults);

    console.log('\n=== Target Document Chunk Distances ===');

    for (const [label, chunks] of [
      ['Existing', oldTargetChunks],
      ['New', newTargetChunks],
    ] as const) {
      console.log(`\n${label}:`);

      const ranked = rankChunks(queryEmbedding, chunks);

      for (const result of ranked) {
        console.log(
          `Chunk ${result.chunkIndex}: ${result.distance.toFixed(4)} | ` +
            `${result.distance <= 0.3 ? 'ACCEPTED' : 'REJECTED'} at 0.30`,
        );
      }
    }

    console.log('\nDiagnostic complete. No database records were modified.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('Software-query inspection failed:', error);
  process.exitCode = 1;
});
