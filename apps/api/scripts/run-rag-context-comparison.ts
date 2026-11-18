import 'dotenv/config';

import { ConfigService } from '@nestjs/config';
import { AiService } from '../src/ai/ai.service.js';
import { KnowledgeBaseService } from '../src/knowledge-base/knowledge-base.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { answerEvaluationCases } from './rag-answer-evaluation.js';

async function main() {
  const config = new ConfigService(process.env);
  const prisma = new PrismaService(config);
  const aiService = new AiService(config);
  const knowledgeBase = new KnowledgeBaseService(prisma, aiService);

  const strategies = [
    { name: 'Top 1', count: 1 },
    { name: 'Top 2', count: 2 },
    { name: 'Top 5', count: 5 },
  ];

  const evaluationCases = [
    ...answerEvaluationCases.map((testCase) => ({
      ...testCase,
      requiredAnswerPhrases: [] as string[],
    })),
    {
      question:
        'What are the office working days and hours, and when is the cafeteria available?',
      expectedBehavior: 'answer' as const,
      expectedDocumentTitles: ['multi-chunk-test'],
      requiredAnswerPhrases: [
        'Monday to Friday',
        '9 AM',
        '8 AM',
        '5 PM',
      ],
    },
  ];

  const results: Record<string, { passed: number; failed: number }> = {
    'Top 1': { passed: 0, failed: 0 },
    'Top 2': { passed: 0, failed: 0 },
    'Top 5': { passed: 0, failed: 0 },
  };

  try {
    await prisma.$connect();

    console.log('\n=== RAG Context Comparison ===\n');

    for (const [index, testCase] of evaluationCases.entries()) {
      console.log(`${index + 1}. ${testCase.question}`);

      const chunks = await knowledgeBase.search(
        testCase.question,
        'AGENT',
      );

      for (const strategy of strategies) {
        const selectedChunks = chunks.slice(0, strategy.count);

        await new Promise((resolve) => setTimeout(resolve, 5000));
        const answer = selectedChunks.length
          ? await aiService.generateKnowledgeAnswer(
              testCase.question,
              selectedChunks.map((chunk) => ({
                documentTitle: chunk.documentTitle,
                content: chunk.content,
              })),
            )
          : 'No relevant knowledge documents were found.';

        const normalizedAnswer = answer.toLowerCase();

        const refuses =
          normalizedAnswer.includes('could not find sufficient information') ||
          normalizedAnswer.includes('no relevant knowledge documents were found') ||
          normalizedAnswer.includes('not enough information') ||
          normalizedAnswer.includes('insufficient information');

        const behaviorCorrect =
          testCase.expectedBehavior === 'refuse' ? refuses : !refuses;

        const hasRelevantSource = selectedChunks.some((chunk) =>
          testCase.expectedDocumentTitles.includes(chunk.documentTitle),
        );

        const requiredPhrasesFound =
          testCase.requiredAnswerPhrases.every((phrase) =>
            normalizedAnswer.includes(phrase.toLowerCase()),
          );

        const testPassed =
          testCase.expectedBehavior === 'refuse'
            ? behaviorCorrect
            : behaviorCorrect && hasRelevantSource && requiredPhrasesFound;

        if (testPassed) {
          results[strategy.name].passed++;
        } else {
          results[strategy.name].failed++;
        }

        console.log(`   ${strategy.name}: ${testPassed ? 'PASS' : 'FAIL'}`);
        console.log(`   Retrieved chunks: ${selectedChunks.length}`);
        console.log(`   Relevant source found: ${hasRelevantSource}`);
        console.log(`   Required facts found: ${requiredPhrasesFound}`);
        console.log(`   Answer: ${answer}`);
      }

      console.log('');
    }

    console.log('=== Comparison Summary ===');

    for (const strategy of strategies) {
      const result = results[strategy.name];
      const total = result.passed + result.failed;

      console.log(
        `${strategy.name}: ${result.passed}/${total} passed (${((result.passed / total) * 100).toFixed(1)}%)`,
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('RAG context comparison failed:', error);
  process.exitCode = 1;
});
