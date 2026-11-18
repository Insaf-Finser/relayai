
export type AnswerEvaluationCase = {
  question: string;
  expectedBehavior: 'answer' | 'refuse';
  expectedDocumentTitles: string[];
};

export const answerEvaluationCases: AnswerEvaluationCase[] = [
  {
    question: 'What responsibilities do support agents have?',
    expectedBehavior: 'answer',
    expectedDocumentTitles: ['embedding-test'],
  },
  {
    question: 'Must a human check AI-generated replies before sending?',
    expectedBehavior: 'answer',
    expectedDocumentTitles: ['embedding-test'],
  },
  {
    question: 'Which days is the office open?',
    expectedBehavior: 'answer',
    expectedDocumentTitles: ['company-facilities'],
  },
  {
    question: 'When can employees access the cafeteria?',
    expectedBehavior: 'answer',
    expectedDocumentTitles: ['company-facilities'],
  },
  {
    question: 'What payment methods does RelayAI accept?',
    expectedBehavior: 'refuse',
    expectedDocumentTitles: [],
  },
  {
    question: 'Does RelayAI offer refunds?',
    expectedBehavior: 'refuse',
    expectedDocumentTitles: [],
  },
  {
    question: 'Does the company provide employee health insurance?',
    expectedBehavior: 'refuse',
    expectedDocumentTitles: [],
  },
  {
    question: 'What is the company annual revenue?',
    expectedBehavior: 'refuse',
    expectedDocumentTitles: [],
  },
    // Hard negatives: related to retrieved content but not answered by it
  {
    question: "What is the office's monthly electricity cost?",
    expectedBehavior: 'refuse',
    expectedDocumentTitles: [],
  },
  {
    question: 'Which software must employees install?',
    expectedBehavior: 'refuse',
    expectedDocumentTitles: [],
  },
  {
    question: 'Who approves meeting-room reservations?',
    expectedBehavior: 'refuse',
    expectedDocumentTitles: [],
  },
  {
    question: "What is the company's refund policy?",
    expectedBehavior: 'refuse',
    expectedDocumentTitles: [],
  },
  {
    question: 'Which payment gateway does RelayAI use?',
    expectedBehavior: 'refuse',
    expectedDocumentTitles: [],
  },
];
