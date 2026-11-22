import 'dotenv/config';

import { ConfigService } from '@nestjs/config';
import { KnowledgeBaseService } from '../src/knowledge-base/knowledge-base.service.js';
import { AiService } from '../src/ai/ai.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { evaluationCases } from './rag-evaluation.js';

const multiFactCase = {
  question:
    'What are the office working days and hours, and when is the cafeteria available?',
  expectedDocumentTitles: ['company-facilities', 'multi-chunk-test'],
  requiredChunkPhrases: ['Monday to Friday', '9 AM', '8 AM', '5 PM'],
};

const cases = [
  ...evaluationCases.map((testCase) => ({
    ...testCase,
    requiredChunkPhrases: [] as string[],
  })),
  multiFactCase,
];

const thresholds = [0.25, 0.3, 0.32, 0.35, 0.4];

const strategies = thresholds.map((threshold) => ({
  name: `Threshold ${threshold.toFixed(2)}`,
  maxDistance: threshold,
}));

type StrategyResult = {
  positiveCases: number;
  positiveHits: number;
  negativeCases: number;
  negativeRetrievals: number;
  relevantChunks: number;
  retrievedChunks: number;
  multiFactCases: number;
  multiFactComplete: number;
};

async function main() {
  const config = new ConfigService(process.env);
  const prisma = new PrismaService(config);
  const aiService = new AiService(config);
  const knowledgeBase = new KnowledgeBaseService(prisma, aiService);

  const results: Record<string, StrategyResult> = {};

  for (const strategy of strategies) {
    results[strategy.name] = {
      positiveCases: 0,
      positiveHits: 0,
      negativeCases: 0,
      negativeRetrievals: 0,
      relevantChunks: 0,
      retrievedChunks: 0,
      multiFactCases: 0,
      multiFactComplete: 0,
    };
  }

  try {
    await prisma.$connect();

    console.log('\n=== RAG Retrieval Quality Evaluation ===\n');

    for (const [index, testCase] of cases.entries()) {
      console.log(`${index + 1}. ${testCase.question}`);

      // Embed and retrieve once per question.
      // All three strategies use the same ranked results.
      const chunks = await knowledgeBase.search(
        testCase.question,
        'AGENT',
        null,
      );
      for (const strategy of strategies) {
        const selectedChunks = chunks.filter(
          (chunk) => chunk.distance <= strategy.maxDistance,
        );
        const result = results[strategy.name];

        const isPositive = testCase.expectedDocumentTitles.length > 0;

        const relevantChunks = selectedChunks.filter((chunk) =>
          testCase.expectedDocumentTitles.includes(chunk.documentTitle),
        );

        const hasRelevantDocument = relevantChunks.length > 0;

        const retrievedContent = selectedChunks
          .map((chunk) => chunk.content)
          .join('\n')
          .toLowerCase();

        const allRequiredFactsRetrieved =
          testCase.requiredChunkPhrases.every((phrase) =>
            retrievedContent.includes(phrase.toLowerCase()),
          );

        result.retrievedChunks += selectedChunks.length;
        result.relevantChunks += relevantChunks.length;

        if (isPositive) {
          result.positiveCases++;

          if (hasRelevantDocument) {
            result.positiveHits++;
          }
        } else {
          result.negativeCases++;

          if (selectedChunks.length > 0) {
            result.negativeRetrievals++;
          }
        }

        if (testCase.requiredChunkPhrases.length > 0) {
          result.multiFactCases++;

          if (allRequiredFactsRetrieved) {
            result.multiFactComplete++;
          }
        }

        console.log(`   ${strategy.name}:`);
        console.log(
          `     Relevant document found: ${hasRelevantDocument}`,
        );
        console.log(
          `     Relevant chunks: ${relevantChunks.length}/${selectedChunks.length}`,
        );

        if (testCase.requiredChunkPhrases.length > 0) {
          console.log(
            `     All required facts retrieved: ${allRequiredFactsRetrieved}`,
          );
        }

        console.log(
          `     Retrieved: ${selectedChunks.map((chunk) => `${chunk.documentTitle} (chunk ${chunk.chunkIndex})`).join(', ') || 'None'}`,
        );
      }

      console.log('');
    }

    console.log('=== Retrieval Quality Summary ===\n');

    for (const strategy of strategies) {
      const result = results[strategy.name];

      const hitRate = result.positiveCases
        ? (result.positiveHits / result.positiveCases) * 100
        : 0;

      const falseRetrievalRate = result.negativeCases
        ? (result.negativeRetrievals / result.negativeCases) * 100
        : 0;

      const precision = result.retrievedChunks
        ? (result.relevantChunks / result.retrievedChunks) * 100
        : 0;

      const multiFactRate = result.multiFactCases
        ? (result.multiFactComplete / result.multiFactCases) * 100
        : 0;

      console.log(strategy.name);
      console.log(
        `  Positive document hit rate: ${hitRate.toFixed(1)}% (${result.positiveHits}/${result.positiveCases})`,
      );
      console.log(
        `  Unsupported-query retrieval rate: ${falseRetrievalRate.toFixed(1)}% (${result.negativeRetrievals}/${result.negativeCases})`,
      );
      console.log(
        `  Document-level precision: ${precision.toFixed(1)}% (${result.relevantChunks}/${result.retrievedChunks} chunks)`,
      );
      console.log(
        `  Multi-fact retrieval completeness: ${multiFactRate.toFixed(1)}% (${result.multiFactComplete}/${result.multiFactCases})`,
      );
      console.log('');
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('RAG retrieval evaluation failed:', error);
  process.exitCode = 1;
});
