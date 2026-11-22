
import 'dotenv/config';

import { ConfigService } from '@nestjs/config';
import { AiService } from '../src/ai/ai.service.js';
import { KnowledgeBaseService } from '../src/knowledge-base/knowledge-base.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { evaluationCases, isRelevantChunk } from './rag-evaluation.js';

async function main() {
  const config = new ConfigService(process.env);
  const prisma = new PrismaService(config);
  const aiService = new AiService(config);
  const knowledgeBase = new KnowledgeBaseService(prisma, aiService);

  try {
    await prisma.$connect();

    const expectedTitles = [
      ...new Set(
        evaluationCases.flatMap((testCase) =>
          testCase.expectedDocumentTitles,
        ),
      ),
    ];

    const existingDocuments = await prisma.knowledgeDocument.findMany({
      where: { title: { in: expectedTitles } },
      select: { title: true },
    });

    const existingTitles = new Set(
      existingDocuments.map((document) => document.title),
    );

    const missingTitles = expectedTitles.filter(
      (title) => !existingTitles.has(title),
    );

    if (missingTitles.length > 0) {
      throw new Error(
        `Missing evaluation documents: ${missingTitles.join(', ')}`,
      );
    }

    let positiveTop1Hits = 0;
    let positiveTop5Hits = 0;
    let positiveCount = 0;
    let negativeFalseRetrievals = 0;
    let negativeCount = 0;

    console.log('\n=== RelayAI RAG Evaluation ===\n');

    const thresholds = [0.2, 0.25, 0.3, 0.31, 0.32, 0.35, 0.4];

    const thresholdStats = thresholds.map((threshold) => ({
        threshold,
        positiveHits: 0,
        positiveCount: 0,
        negativeFalseRetrievals: 0,
        negativeCount: 0,
        acceptedChunks: 0,
        relevantAcceptedChunks: 0,
    }));

    for (const [index, testCase] of evaluationCases.entries()) {
      const results = await knowledgeBase.search(
        testCase.question,
        'AGENT',
        null,
        );

        const answerResult = await knowledgeBase.ask(
            testCase.question,
            'AGENT',
        );

      const isPositive = testCase.expectedDocumentTitles.length > 0;

      const relevantResults = results.filter((result) =>
        isRelevantChunk(result, testCase),
    );

      for (const stats of thresholdStats) {
        const acceptedResults = results.filter(
            (result) => Number(result.distance) <= stats.threshold,
        );

        const relevantAcceptedResults = acceptedResults.filter((result) =>
            isRelevantChunk(result, testCase),
        );

        stats.acceptedChunks += acceptedResults.length;
        stats.relevantAcceptedChunks += relevantAcceptedResults.length;

        if (isPositive) {
            stats.positiveCount++;

            if (relevantAcceptedResults.length > 0) {
            stats.positiveHits++;
            }
        } else {
            stats.negativeCount++;

            if (acceptedResults.length > 0) {
            stats.negativeFalseRetrievals++;
            }
        }
        }

      if (isPositive) {
        positiveCount++;

        if (
          results.length > 0 &&
          isRelevantChunk(results[0], testCase)
        ) {
          positiveTop1Hits++;
        }

        if (relevantResults.length > 0) {
          positiveTop5Hits++;
        }
      } else {
        negativeCount++;

        if (results.length > 0) {
          negativeFalseRetrievals++;
        }
      }

      console.log(`${index + 1}. ${testCase.question}`);

      if (results.length === 0) {
        console.log('   No results returned.');
      }

      results.forEach((result, rank) => {
        const relevant = isRelevantChunk(result, testCase);

        console.log(
          `   ${rank + 1}. ${result.documentTitle}` +
            ` | distance: ${Number(result.distance).toFixed(4)}` +
            ` | ${relevant ? 'RELEVANT' : 'NOT RELEVANT'}`,
        );
      });

      console.log(`   Generated answer: ${answerResult.answer}`);
        console.log(
        `   Answer sources: ${
            answerResult.sources.map((source) => source.documentTitle).join(', ') ||
            'None'
        }`,
        );

      console.log('');
    }

    console.log('=== Evaluation Metrics ===');

    console.log(
      `Positive Top-1 Hit Rate: ${positiveTop1Hits}/${positiveCount} ` +
        `(${((positiveTop1Hits / positiveCount) * 100).toFixed(1)}%)`,
    );

    console.log(
      `Positive Top-5 Hit Rate: ${positiveTop5Hits}/${positiveCount} ` +
        `(${((positiveTop5Hits / positiveCount) * 100).toFixed(1)}%)`,
    );

    console.log(
      `Negative False Retrieval Rate: ${negativeFalseRetrievals}/${negativeCount} ` +
        `(${((negativeFalseRetrievals / negativeCount) * 100).toFixed(1)}%)`,
    );

    console.log('\n=== Threshold Comparison ===');

    for (const stats of thresholdStats) {
        const positiveRate =
            (stats.positiveHits / stats.positiveCount) * 100;

        const falseRate =
            (stats.negativeFalseRetrievals / stats.negativeCount) * 100;

        const chunkPrecision =
            stats.acceptedChunks > 0
            ? (
                (stats.relevantAcceptedChunks / stats.acceptedChunks) *
                100
                ).toFixed(1)
            : 'N/A';

        console.log(
            `Threshold ${stats.threshold.toFixed(2)} | ` +
            `Positive query hit rate: ${positiveRate.toFixed(1)}% | ` +
            `Negative false acceptance rate: ${falseRate.toFixed(1)}% | ` +
            `Chunk precision: ${chunkPrecision} | ` +
            `Accepted chunks: ${stats.acceptedChunks}`,
        );
    }

  } finally {
    await prisma.$disconnect();
  }


}

main().catch((error: unknown) => {
  console.error('RAG evaluation failed:', error);
  process.exitCode = 1;
});
