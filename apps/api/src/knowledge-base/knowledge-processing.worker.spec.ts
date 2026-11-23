import { ConfigService } from '@nestjs/config';
import type { Job } from 'bullmq';

import { AiService } from '../ai/ai.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ProcessKnowledgeDocumentJob } from './knowledge-processing.queue.js';
import { KnowledgeProcessingWorker } from './knowledge-processing.worker.js';

const workerState = vi.hoisted(() => ({
  processor: undefined as
    | ((job: unknown) => Promise<unknown>)
    | undefined,
}));

vi.mock('bullmq', () => ({
  Worker: class {
    constructor(
      _queueName: string,
      processor: (job: unknown) => Promise<unknown>,
    ) {
      workerState.processor = processor;
    }

    on() {
      return this;
    }

    async waitUntilReady() {
      return this;
    }

    async close() {
      return undefined;
    }
  },
}));

describe('KnowledgeProcessingWorker', () => {
  let service: KnowledgeProcessingWorker;

  const documentId = 'document-1';

  const mockConfigService = {
    get: vi.fn().mockReturnValue('redis://localhost:6379'),
  };

  const mockPrisma = {
    knowledgeDocument: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    $executeRaw: vi.fn(),
  };

  const mockAiService = {
    generateEmbedding: vi.fn(),
  };

  const createJob = (
    attemptsMade = 0,
    attempts = 3,
  ) =>
    ({
      data: { documentId },
      attemptsMade,
      opts: { attempts },
    }) as Job<ProcessKnowledgeDocumentJob>;

  const createDocument = (
    processingStatus: string = 'PENDING',
  ) => ({
    id: documentId,
    processingStatus,
    chunks: [
      {
        id: 'chunk-1',
        content: 'First chunk content',
        chunkIndex: 0,
      },
      {
        id: 'chunk-2',
        content: 'Second chunk content',
        chunkIndex: 1,
      },
    ],
  });

  const processJob = async (
    job = createJob(),
  ) => {
    if (!workerState.processor) {
      throw new Error('Worker processor was not initialized.');
    }

    return workerState.processor(job);
  };

  beforeEach(() => {
    vi.clearAllMocks();

    workerState.processor = undefined;

    mockConfigService.get.mockReturnValue(
      'redis://localhost:6379',
    );

    mockPrisma.knowledgeDocument.findUnique.mockResolvedValue(
      createDocument(),
    );

    mockPrisma.knowledgeDocument.update.mockResolvedValue(
      {},
    );

    mockPrisma.$executeRaw.mockResolvedValue(1);

    mockAiService.generateEmbedding.mockResolvedValue(
      [0.1, 0.2, 0.3],
    );

    service = new KnowledgeProcessingWorker(
      mockConfigService as unknown as ConfigService,
      mockPrisma as unknown as PrismaService,
      mockAiService as unknown as AiService,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
    expect(workerState.processor).toBeDefined();
  });

  it('should process every chunk and mark the document completed', async () => {
    await processJob();

    expect(
      mockPrisma.knowledgeDocument.findUnique,
    ).toHaveBeenCalledWith({
      where: { id: documentId },
      select: {
        id: true,
        processingStatus: true,
        chunks: {
          select: {
            id: true,
            content: true,
            chunkIndex: true,
          },
          orderBy: {
            chunkIndex: 'asc',
          },
        },
      },
    });

    expect(
      mockAiService.generateEmbedding,
    ).toHaveBeenCalledTimes(2);

    expect(
      mockAiService.generateEmbedding,
    ).toHaveBeenNthCalledWith(1, 'First chunk content');

    expect(
      mockAiService.generateEmbedding,
    ).toHaveBeenNthCalledWith(2, 'Second chunk content');

    expect(mockPrisma.$executeRaw).toHaveBeenCalledTimes(2);

    expect(
      mockPrisma.knowledgeDocument.update,
    ).toHaveBeenNthCalledWith(1, {
      where: { id: documentId },
      data: {
        processingStatus: 'PROCESSING',
        processingError: null,
      },
    });

    expect(
      mockPrisma.knowledgeDocument.update,
    ).toHaveBeenNthCalledWith(2, {
      where: { id: documentId },
      data: {
        processingStatus: 'COMPLETED',
        processingError: null,
      },
    });
  });

  it('should skip a document that no longer exists', async () => {
    mockPrisma.knowledgeDocument.findUnique.mockResolvedValue(
      null,
    );

    await processJob();

    expect(
      mockAiService.generateEmbedding,
    ).not.toHaveBeenCalled();

    expect(
      mockPrisma.knowledgeDocument.update,
    ).not.toHaveBeenCalled();
  });

  it('should skip a document that is already completed', async () => {
    mockPrisma.knowledgeDocument.findUnique.mockResolvedValue(
      createDocument('COMPLETED'),
    );

    await processJob();

    expect(
      mockAiService.generateEmbedding,
    ).not.toHaveBeenCalled();

    expect(
      mockPrisma.knowledgeDocument.update,
    ).not.toHaveBeenCalled();
  });

  it('should return the document to PENDING when an attempt fails', async () => {
    const embeddingError = new Error('Embedding service unavailable');

    mockAiService.generateEmbedding.mockRejectedValue(
      embeddingError,
    );

    await expect(
      processJob(createJob(0, 3)),
    ).rejects.toThrow('Embedding service unavailable');

    expect(
      mockPrisma.knowledgeDocument.update,
    ).toHaveBeenLastCalledWith({
      where: { id: documentId },
      data: {
        processingStatus: 'PENDING',
        processingError: null,
      },
    });
  });

  it('should mark the document FAILED after the final attempt', async () => {
    const embeddingError = new Error('Embedding service unavailable');

    mockAiService.generateEmbedding.mockRejectedValue(
      embeddingError,
    );

    await expect(
      processJob(createJob(2, 3)),
    ).rejects.toThrow('Embedding service unavailable');

    expect(
      mockPrisma.knowledgeDocument.update,
    ).toHaveBeenLastCalledWith({
      where: { id: documentId },
      data: {
        processingStatus: 'FAILED',
        processingError:
          'Unable to process document embeddings.',
      },
    });
  });

  it('should mark an empty document as failed on its final attempt', async () => {
    mockPrisma.knowledgeDocument.findUnique.mockResolvedValue({
      id: documentId,
      processingStatus: 'PENDING',
      chunks: [],
    });

    await expect(
      processJob(createJob(2, 3)),
    ).rejects.toThrow('Document contains no chunks.');

    expect(
      mockPrisma.knowledgeDocument.update,
    ).toHaveBeenLastCalledWith({
      where: { id: documentId },
      data: {
        processingStatus: 'FAILED',
        processingError:
          'Unable to process document embeddings.',
      },
    });
  });
});
