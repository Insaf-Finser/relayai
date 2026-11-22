
import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';

import { KnowledgeBaseService } from './knowledge-base.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AiService } from '../ai/ai.service.js';

describe('KnowledgeBaseService', () => {
  let service: KnowledgeBaseService;

  const mockPrisma = {
    $queryRaw: vi.fn(),
  };

  const mockAiService = {
    generateEmbedding: vi.fn(),
    generateKnowledgeAnswer: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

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
      ],
    }).compile();

    service = module.get<KnowledgeBaseService>(KnowledgeBaseService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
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
