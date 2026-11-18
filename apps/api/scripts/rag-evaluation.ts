
type EvaluationCase = {
    question: string;
    expectedDocumentTitles: string[];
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
        expectedDocumentTitles: ['company-facilities'],
    },
    {
        question: 'Where can employees reserve meeting rooms?',
        expectedDocumentTitles: ['company-facilities'],
    },
    {
        question: 'When can employees access the cafeteria?',
        expectedDocumentTitles: ['company-facilities'],
    },
    {
        question: 'Can a support agent send an AI reply without checking it?',
        expectedDocumentTitles: ['embedding-test'],
    },
    {
        question: 'What time does the cafeteria close?',
        expectedDocumentTitles: ['company-facilities'],
    },
    {
        question: 'Does RelayAI support credit card payments?',
        expectedDocumentTitles: [],
    },
    {
        question: 'Can employees book meeting rooms using the internal calendar?',
        expectedDocumentTitles: ['company-facilities'],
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
        question: 'Which software must employees install?',
        expectedDocumentTitles: [],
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
