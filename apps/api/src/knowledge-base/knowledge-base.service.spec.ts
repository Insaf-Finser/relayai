import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';

import { KnowledgeProcessingQueue } from './knowledge-processing.queue.js';
import { KnowledgeBaseService } from './knowledge-base.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AiService } from '../ai/ai.service.js';

describe('KnowledgeBaseService', () => {
  let service: KnowledgeBaseService;

  const mockTransactionClient = {
    knowledgeDocument: {
      create: vi.fn(),
    },
    $executeRaw: vi.fn(),
  };

  const mockPrisma = {
    $queryRaw: vi.fn(),
    $transaction: vi.fn(),
    knowledgeDocument: {
      update: vi.fn(),
    },
  };

  const mockAiService = {
    generateEmbedding: vi.fn(),
    generateKnowledgeAnswer: vi.fn(),
  };

  const mockKnowledgeProcessingQueue = {
    addDocumentProcessingJob: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    mockKnowledgeProcessingQueue.addDocumentProcessingJob.mockResolvedValue(
      undefined,
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        KnowledgeBaseService,
        {
          provide: PrismaService,
          useValue: mockPrisma,
        },
        {
          provide: AiService,
          useValue: mockAiService,
        },
        {
          provide: KnowledgeProcessingQueue,
          useValue: mockKnowledgeProcessingQueue,
        },
      ],
    }).compile();

    service = module.get<KnowledgeBaseService>(KnowledgeBaseService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('upload', () => {
    const createTextFile = (
      filename = 'support-guide.txt',
      content = 'Customers can contact support by creating a ticket.',
    ) =>
      ({
        originalname: filename,
        mimetype: 'text/plain',
        size: Buffer.byteLength(content),
        buffer: Buffer.from(content),
      }) as Express.Multer.File;

    it('should reject customer uploads', async () => {
      await expect(
        service.upload(createTextFile(), 'customer-1', 'CUSTOMER'),
      ).rejects.toThrow(ForbiddenException);

      expect(mockAiService.generateEmbedding).not.toHaveBeenCalled();
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('should reject unsupported file types', async () => {
      await expect(
        service.upload(createTextFile('guide.docx'), 'agent-1', 'AGENT'),
      ).rejects.toThrow('Only PDF and TXT files are supported.');

      expect(mockAiService.generateEmbedding).not.toHaveBeenCalled();
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('should reject empty text files', async () => {
      await expect(
        service.upload(createTextFile('empty.txt', '   '), 'agent-1', 'AGENT'),
      ).rejects.toThrow('The uploaded document contains no extractable text.');

      expect(mockAiService.generateEmbedding).not.toHaveBeenCalled();
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('should reject invalid binary text files', async () => {
      const file = createTextFile('invalid.txt', 'invalid');
      file.buffer = Buffer.from([0x41, 0x00, 0x42]);

      await expect(
        service.upload(file, 'agent-1', 'AGENT'),
      ).rejects.toThrow('Invalid text file.');

      expect(mockAiService.generateEmbedding).not.toHaveBeenCalled();
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });


    it('should create a pending document and enqueue processing', async () => {
      const file = createTextFile();

      const createdDocument = {
        id: 'document-1',
        title: 'support-guide',
        originalName: file.originalname,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        createdAt: new Date(),
        processingStatus: 'PENDING',
        chunks: [
          {
            id: 'chunk-1',
            chunkIndex: 0,
            charCount: file.buffer.toString('utf-8').length,
          },
        ],
      };

      mockTransactionClient.knowledgeDocument.create.mockResolvedValue(
        createdDocument,
      );

      mockPrisma.$transaction.mockImplementation(
        async (
          callback: (
            tx: typeof mockTransactionClient,
          ) => Promise<unknown>,
        ) => callback(mockTransactionClient),
      );

      const result = await service.upload(file, 'agent-1', 'AGENT');

      expect(result).toEqual(createdDocument);

      expect(
        mockTransactionClient.knowledgeDocument.create,
      ).toHaveBeenCalledTimes(1);

      expect(
        mockTransactionClient.knowledgeDocument.create,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            processingStatus: 'PENDING',
          }),
        }),
      );

      expect(
        mockKnowledgeProcessingQueue.addDocumentProcessingJob,
      ).toHaveBeenCalledWith('document-1');

      expect(mockAiService.generateEmbedding).not.toHaveBeenCalled();
      expect(mockTransactionClient.$executeRaw).not.toHaveBeenCalled();
      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    });

    it('should mark the document failed when queue submission fails', async () => {
      const file = createTextFile();

      const createdDocument = {
        id: 'document-2',
        title: 'support-guide',
        originalName: file.originalname,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        createdAt: new Date(),
        processingStatus: 'PENDING',
        chunks: [],
      };

      mockTransactionClient.knowledgeDocument.create.mockResolvedValue(
        createdDocument,
      );

      mockPrisma.$transaction.mockImplementation(
        async (
          callback: (
            tx: typeof mockTransactionClient,
          ) => Promise<unknown>,
        ) => callback(mockTransactionClient),
      );

      mockKnowledgeProcessingQueue.addDocumentProcessingJob.mockRejectedValue(
        new Error('Redis unavailable'),
      );

      mockPrisma.knowledgeDocument.update.mockResolvedValue({
        ...createdDocument,
        processingStatus: 'FAILED',
      });

      await expect(
        service.upload(file, 'agent-1', 'AGENT'),
      ).rejects.toThrow(
        'Document was saved but could not be queued for processing.',
      );

      expect(mockPrisma.knowledgeDocument.update).toHaveBeenCalledWith({
        where: { id: 'document-2' },
        data: {
          processingStatus: 'FAILED',
          processingError: 'Unable to queue document processing.',
        },
      });
    });

    it('should propagate transaction failures without enqueueing a job', async () => {
      mockPrisma.$transaction.mockRejectedValue(
        new Error('Database transaction failed'),
      );

      await expect(
        service.upload(createTextFile(), 'agent-1', 'AGENT'),
      ).rejects.toThrow('Database transaction failed');

      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);

      expect(
        mockKnowledgeProcessingQueue.addDocumentProcessingJob,
      ).not.toHaveBeenCalled();
    });

    it('should not generate embeddings during upload', async () => {
      const file = createTextFile();

      const createdDocument = {
        id: 'document-3',
        title: 'support-guide',
        originalName: file.originalname,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        createdAt: new Date(),
        processingStatus: 'PENDING',
        chunks: [],
      };

      mockTransactionClient.knowledgeDocument.create.mockResolvedValue(
        createdDocument,
      );

      mockPrisma.$transaction.mockImplementation(
        async (
          callback: (
            tx: typeof mockTransactionClient,
          ) => Promise<unknown>,
        ) => callback(mockTransactionClient),
      );

      await service.upload(file, 'agent-1', 'AGENT');

      expect(mockAiService.generateEmbedding).not.toHaveBeenCalled();
      expect(mockTransactionClient.$executeRaw).not.toHaveBeenCalled();
    });

  });
  describe('search', () => {
    it('should generate an embedding and return matching chunks for an agent', async () => {
      const embedding = Array(768).fill(0.1);

      const chunks = [
        {
          id: 'chunk-1',
          content: 'Customers can create support tickets.',
          chunkIndex: 0,
          documentId: 'document-1',
          documentTitle: 'Support Guide',
          originalName: 'support-guide.txt',
          distance: 0.2,
        },
      ];

      mockAiService.generateEmbedding.mockResolvedValue(embedding);
      mockPrisma.$queryRaw.mockResolvedValue(chunks);

      const result = await service.search(
        'How can customers report a problem?',
        'AGENT',
      );

      expect(mockAiService.generateEmbedding).toHaveBeenCalledWith(
        'How can customers report a problem?',
      );
      expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(1);
      expect(result).toEqual(chunks);
    });

    it('should apply the maximum cosine distance threshold', async () => {
      mockAiService.generateEmbedding.mockResolvedValue(
        Array(768).fill(0.1),
      );
      mockPrisma.$queryRaw.mockResolvedValue([]);

      await service.search('What are the office hours?', 'AGENT');

      const query = mockPrisma.$queryRaw.mock.calls[0];

      expect(query).toBeDefined();
      expect(query[0].join('?')).toContain(
        'kc."embedding" <=> ?::vector <= ?',
      );
      expect(query.slice(1).filter((value) => value === 0.3)).toHaveLength(2);
    });



    it('should reject customer access', async () => {
      await expect(
        service.search('How can customers report a problem?', 'CUSTOMER'),
      ).rejects.toThrow(ForbiddenException);

      expect(mockAiService.generateEmbedding).not.toHaveBeenCalled();
      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('should reject an empty query', async () => {
      await expect(
        service.search('   ', 'AGENT'),
      ).rejects.toThrow();

      expect(mockAiService.generateEmbedding).not.toHaveBeenCalled();
      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('should allow admin access', async () => {
      const embedding = Array(768).fill(0.1);
      const chunks = [
        {
          id: 'chunk-1',
          content: 'Support information.',
          chunkIndex: 0,
          documentId: 'document-1',
          documentTitle: 'Support Guide',
          originalName: 'support-guide.txt',
          distance: 0.2,
        },
      ];

      mockAiService.generateEmbedding.mockResolvedValue(embedding);
      mockPrisma.$queryRaw.mockResolvedValue(chunks);

      const result = await service.search(
        'Find support information',
        'ADMIN',
      );

      expect(result).toEqual(chunks);
      expect(mockAiService.generateEmbedding).toHaveBeenCalledTimes(1);
      expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(1);
    });
  });


  describe('ask', () => {
    it('should generate an answer using retrieved chunks', async () => {
      const embedding = Array(768).fill(0.1);

      const chunks = [
        {
          id: 'chunk-1',
          content: 'Customers can create support tickets.',
          chunkIndex: 0,
          documentId: 'document-1',
          documentTitle: 'Support Guide',
          originalName: 'support-guide.txt',
          distance: 0.2,
        },
      ];

      mockAiService.generateEmbedding.mockResolvedValue(embedding);
      mockPrisma.$queryRaw.mockResolvedValue(chunks);
      mockAiService.generateKnowledgeAnswer.mockResolvedValue(
        'Customers can create support tickets. Source: Support Guide',
      );

      const result = await service.ask(
        'How can customers report a problem?',
        'AGENT',
      );

      expect(mockAiService.generateEmbedding).toHaveBeenCalledWith(
        'How can customers report a problem?',
      );

      expect(mockAiService.generateKnowledgeAnswer).toHaveBeenCalledWith(
        'How can customers report a problem?',
        [
          {
            documentTitle: 'Support Guide',
            content: 'Customers can create support tickets.',
          },
        ],
      );

      expect(result.answer).toContain('Customers can create support tickets.');
      expect(result.sources).toHaveLength(1);
      expect(result.sources[0].documentTitle).toBe('Support Guide');
    });

    it('should return a fallback when no relevant chunks are found', async () => {
      mockAiService.generateEmbedding.mockResolvedValue(
        Array(768).fill(0.1),
      );
      mockPrisma.$queryRaw.mockResolvedValue([]);

      const result = await service.ask(
        'What payment methods are supported?',
        'AGENT',
      );

      expect(result.answer).toBe(
        'No relevant knowledge documents were found.',
      );
      expect(result.sources).toEqual([]);

      expect(mockAiService.generateKnowledgeAnswer).not.toHaveBeenCalled();
    });


    it('should reject customer access', async () => {
      await expect(
        service.ask('How can customers report a problem?', 'CUSTOMER'),
      ).rejects.toThrow(ForbiddenException);

      expect(mockAiService.generateEmbedding).not.toHaveBeenCalled();
      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
      expect(mockAiService.generateKnowledgeAnswer).not.toHaveBeenCalled();
    });

    it('should reject an empty question', async () => {
      await expect(
        service.ask('   ', 'AGENT'),
      ).rejects.toThrow();

      expect(mockAiService.generateEmbedding).not.toHaveBeenCalled();
      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
      expect(mockAiService.generateKnowledgeAnswer).not.toHaveBeenCalled();
    });

    it('should propagate embedding generation errors', async () => {
      mockAiService.generateEmbedding.mockRejectedValue(
        new Error('Embedding generation failed'),
      );

      await expect(
        service.ask('How can customers report a problem?', 'AGENT'),
      ).rejects.toThrow('Embedding generation failed');

      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
      expect(mockAiService.generateKnowledgeAnswer).not.toHaveBeenCalled();
    });

    it('should propagate database retrieval errors', async () => {
      mockAiService.generateEmbedding.mockResolvedValue(
        Array(768).fill(0.1),
      );

      mockPrisma.$queryRaw.mockRejectedValue(
        new Error('Database retrieval failed'),
      );

      await expect(
        service.ask('How can customers report a problem?', 'AGENT'),
      ).rejects.toThrow('Database retrieval failed');

      expect(mockAiService.generateKnowledgeAnswer).not.toHaveBeenCalled();
    });

    it('should allow admin access', async () => {
      mockAiService.generateEmbedding.mockResolvedValue(
        Array(768).fill(0.1),
      );

      mockPrisma.$queryRaw.mockResolvedValue([
        {
          id: 'chunk-1',
          content: 'Customers can create support tickets.',
          chunkIndex: 0,
          documentId: 'document-1',
          documentTitle: 'Support Guide',
          originalName: 'support-guide.txt',
          distance: 0.2,
        },
      ]);

      mockAiService.generateKnowledgeAnswer.mockResolvedValue(
        'Customers can create support tickets.',
      );

      const result = await service.ask(
        'How can customers report a problem?',
        'ADMIN',
      );

      expect(result.answer).toContain('Customers can create support tickets.');
      expect(result.sources).toHaveLength(1);
      expect(mockAiService.generateKnowledgeAnswer).toHaveBeenCalledTimes(1);
    });
  });

});
