import 'dotenv/config';

import { ConfigService } from '@nestjs/config';
import { AiService } from '../src/ai/ai.service.js';
import { KnowledgeBaseService } from '../src/knowledge-base/knowledge-base.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { evaluationCases } from './rag-evaluation.js';

const cases = [
  ...evaluationCases,
  {
    question:
      'What are the office working days and hours, and when is the cafeteria available?',
    expectedDocumentTitles: ['company-facilities', 'multi-chunk-test'],
  },
];

async function main() {
  const config = new ConfigService(process.env);
  const prisma = new PrismaService(config);
  const aiService = new AiService(config);
  const knowledgeBase = new KnowledgeBaseService(prisma, aiService);

  const relevantDistances: number[] = [];
  const irrelevantDistances: number[] = [];

  try {
    await prisma.$connect();

    console.log('\n=== RAG Distance Analysis ===\n');

    for (const [index, testCase] of cases.entries()) {
      console.log(`${index + 1}. ${testCase.question}`);

      const chunks = await knowledgeBase.search(
        testCase.question,
        'AGENT',
        null,
      );

      for (const [rank, chunk] of chunks.entries()) {
        const relevant = testCase.expectedDocumentTitles.includes(
          chunk.documentTitle,
        );

        if (relevant) {
          relevantDistances.push(chunk.distance);
        } else {
          irrelevantDistances.push(chunk.distance);
        }

        console.log(
          `   Rank ${rank + 1} | Distance: ${chunk.distance.toFixed(4)} | ${relevant ? 'RELEVANT' : 'IRRELEVANT'} | ${chunk.documentTitle} | Chunk ${chunk.chunkIndex}`,
        );
      }

      console.log('');
    }

    const average = (values: number[]) =>
      values.length
        ? values.reduce((sum, value) => sum + value, 0) / values.length
        : null;

    const relevantAverage = average(relevantDistances);
    const irrelevantAverage = average(irrelevantDistances);

    console.log('=== Distance Summary ===');

    console.log(
      `Relevant chunks: ${relevantDistances.length}`,
    );
    console.log(
      `Irrelevant chunks: ${irrelevantDistances.length}`,
    );
    console.log(
      `Average relevant distance: ${relevantAverage?.toFixed(4) ?? 'N/A'}`,
    );
    console.log(
      `Average irrelevant distance: ${irrelevantAverage?.toFixed(4) ?? 'N/A'}`,
    );

    console.log('\nLower cosine distance means greater vector similarity.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('RAG distance analysis failed:', error);
  process.exitCode = 1;
});
