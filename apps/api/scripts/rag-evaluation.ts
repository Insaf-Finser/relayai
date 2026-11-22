
export type EvaluationCase = {
    question: string;
    expectedDocumentTitles: string[];
    expectedContentFragments?: string[];
};

export const evaluationCases: EvaluationCase[] = [
  // Questions answerable from embedding-test
    {
        question: 'How can users contact support when they have a problem?',
        expectedDocumentTitles: ['embedding-test'],
    },
    {
        question: 'What responsibilities do support agents have?',
        expectedDocumentTitles: ['embedding-test'],
    },
    {
        question: 'Must a human check AI-generated replies before they are sent?',
        expectedDocumentTitles: ['embedding-test'],
    },
    {
        question: 'Can customers report issues through support tickets?',
        expectedDocumentTitles: ['embedding-test'],
    },
    {
        question: 'What can agents use AI to generate?',
        expectedDocumentTitles: ['embedding-test'],
    },

    // Questions deliberately unsupported by either document
    {
        question: 'What payment methods does RelayAI accept?',
        expectedDocumentTitles: [],
    },
    {
        question: 'Does RelayAI offer refunds?',
        expectedDocumentTitles: [],
    },

    // Questions answerable from company-facilities
    {
        question: 'Which days is the office open?',
        expectedDocumentTitles: [
            'company-facilities',
            'multi-chunk-test',
        ],
    },
    {
        question: 'Where can employees reserve meeting rooms?',
        expectedDocumentTitles: [
            'company-facilities',
            'multi-chunk-test',
        ],
    },
    {
        question: 'When can employees access the cafeteria?',
        expectedDocumentTitles: [
            'company-facilities',
            'multi-chunk-test',
        ],
    },
    {
        question: 'Can a support agent send an AI reply without checking it?',
        expectedDocumentTitles: ['embedding-test'],
    },
    {
        question: 'What time does the cafeteria close?',
        expectedDocumentTitles: [
            'company-facilities',
            'multi-chunk-test',
        ],
    },
    {
        question: 'Does RelayAI support credit card payments?',
        expectedDocumentTitles: [],
    },
    {
        question: 'Can employees book meeting rooms using the internal calendar?',
        expectedDocumentTitles: [
            'company-facilities',
            'multi-chunk-test',
        ],
    },
    {
        question: 'Does the company provide employee health insurance?',
        expectedDocumentTitles: [],
    },
        // Hard negative questions: semantically related but unsupported
    {
        question: "What is the office's monthly electricity cost?",
        expectedDocumentTitles: [],
    },
    {
        question: 'Are employees allowed to install unauthorized software on company devices?',
        expectedDocumentTitles: ['multi-chunk-test'],
        expectedContentFragments: [
            'Employees should not install unauthorized software on company devices.',
        ],
    },
    {
        question: 'Who approves meeting-room reservations?',
        expectedDocumentTitles: [],
    },
    {
        question: "What is the company's refund policy?",
        expectedDocumentTitles: [],
    },
    {
        question: 'Which payment gateway does RelayAI use?',
        expectedDocumentTitles: [],
    },
];

export function isRelevantChunk(
  chunk: {
    documentTitle: string;
    content: string;
  },
  testCase: EvaluationCase,
): boolean {
  if (!testCase.expectedDocumentTitles.includes(chunk.documentTitle)) {
    return false;
  }

  const fragments = testCase.expectedContentFragments;

  if (!fragments || fragments.length === 0) {
    return true;
  }

  const normalizedContent = chunk.content.replace(/\s+/g, ' ').trim();

  return fragments.some((fragment) =>
    normalizedContent.includes(fragment.replace(/\s+/g, ' ').trim()),
  );
}