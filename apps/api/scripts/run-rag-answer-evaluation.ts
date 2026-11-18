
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

  let passed = 0;
  let failed = 0;

  try {
    await prisma.$connect();

    console.log('\n=== RelayAI RAG Answer Evaluation ===\n');

    for (const [index, testCase] of answerEvaluationCases.entries()) {
      console.log(`${index + 1}. ${testCase.question}`);

      const result = await knowledgeBase.ask(
        testCase.question,
        'AGENT',
      );

      const answer = result.answer.toLowerCase();

      const hasRelevantSource = result.sources.some((source) =>
        testCase.expectedDocumentTitles.includes(source.documentTitle),
      );

      const refuses =
        answer.includes('could not find sufficient information') ||
        answer.includes('no relevant knowledge documents were found') ||
        answer.includes('not enough information') ||
        answer.includes('insufficient information') ||
        answer.includes('do not list any specific') ||
        answer.includes('does not specify') ||
        answer.includes('not specified in the provided') ||
        answer.includes('do not mention any specific') ||
        answer.includes('does not mention any specific');

      const behaviorCorrect =
        testCase.expectedBehavior === 'refuse' ? refuses : !refuses;

      const sourcesCorrect =
        testCase.expectedBehavior === 'refuse'
          ? result.sources.length === 0 || !hasRelevantSource
          : hasRelevantSource;

      const testPassed = behaviorCorrect && sourcesCorrect;

      if (testPassed) {
        passed++;
      } else {
        failed++;
      }

      console.log(`   Expected: ${testCase.expectedBehavior}`);
      console.log(`   Actual refusal detected: ${refuses}`);
      console.log(`   Relevant source found: ${hasRelevantSource}`);
      console.log(`   Sources: ${result.sources.map((source) => source.documentTitle).join(', ') || 'None'}`);
      console.log(`   Answer: ${result.answer}`);
      console.log(`   Result: ${testPassed ? 'PASS' : 'FAIL'}`);
      console.log('');
    }

    console.log('=== Answer Evaluation Summary ===');
    console.log(`Passed: ${passed}/${answerEvaluationCases.length}`);
    console.log(`Failed: ${failed}/${answerEvaluationCases.length}`);
    console.log(
      `Pass rate: ${((passed / answerEvaluationCases.length) * 100).toFixed(1)}%`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('Answer evaluation failed:', error);
  process.exitCode = 1;
});
