import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  Job,
  Worker,
  type ConnectionOptions,
} from 'bullmq';

import { AiService } from '../ai/ai.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  KNOWLEDGE_PROCESSING_QUEUE,
  ProcessKnowledgeDocumentJob,
} from './knowledge-processing.queue.js';

@Injectable()
export class KnowledgeProcessingWorker
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(
    KnowledgeProcessingWorker.name,
  );

  private worker: Worker<ProcessKnowledgeDocumentJob>;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly aiService: AiService,
  ) {
    const redisUrl =
      this.configService.get<string>('REDIS_URL');

    if (!redisUrl) {
      throw new Error('REDIS_URL is not configured.');
    }

    const parsedUrl = new URL(redisUrl);

    const connection: ConnectionOptions = {
      host: parsedUrl.hostname,
      port: Number(parsedUrl.port || 6379),
      maxRetriesPerRequest: null,

      ...(parsedUrl.password
        ? { password: decodeURIComponent(parsedUrl.password) }
        : {}),

      ...(parsedUrl.username
        ? { username: decodeURIComponent(parsedUrl.username) }
        : {}),

      ...(parsedUrl.protocol === 'rediss:'
        ? { tls: {} }
        : {}),
    };

    this.worker =
      new Worker<ProcessKnowledgeDocumentJob>(
        KNOWLEDGE_PROCESSING_QUEUE,
        async (job) => this.processDocument(job),
        {
          connection,
          concurrency: 1,
        },
      );

    this.worker.on('completed', (job) => {
      this.logger.log(
        `Document processing completed: ${job.data.documentId}`,
      );
    });

    this.worker.on('failed', (job, error) => {
      this.logger.error(
        `Document processing job failed: ${job?.data.documentId}`,
        error.stack,
      );
    });
  }

  async onModuleInit() {
    await this.worker.waitUntilReady();

    this.logger.log('Knowledge processing worker is ready.');
  }

  private async processDocument(
    job: Job<ProcessKnowledgeDocumentJob>,
  ) {
    const { documentId } = job.data;

    this.logger.log(
      `Starting document processing: ${documentId}`,
    );

    try {
      const document =
        await this.prisma.knowledgeDocument.findUnique({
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

      // The document may have been deleted after upload.
      if (!document) {
        this.logger.warn(
          `Document no longer exists: ${documentId}`,
        );
        return;
      }

      // Avoid processing an already completed document.
      if (document.processingStatus === 'COMPLETED') {
        this.logger.log(
          `Document is already completed: ${documentId}`,
        );
        return;
      }

      if (document.chunks.length === 0) {
        throw new Error('Document contains no chunks.');
      }

      await this.prisma.knowledgeDocument.update({
        where: { id: documentId },
        data: {
          processingStatus: 'PROCESSING',
          processingError: null,
        },
      });

      // Generate and save embeddings sequentially.
      for (const chunk of document.chunks) {
        const embedding =
          await this.aiService.generateEmbedding(
            chunk.content,
          );

        const vector = `[${embedding.join(',')}]`;

        await this.prisma.$executeRaw`
          UPDATE "KnowledgeChunk"
          SET "embedding" = ${vector}::vector
          WHERE "id" = ${chunk.id}
        `;

        this.logger.debug(
          `Embedded chunk ${chunk.chunkIndex} of document ${documentId}`,
        );
      }

      await this.prisma.knowledgeDocument.update({
        where: { id: documentId },
        data: {
          processingStatus: 'COMPLETED',
          processingError: null,
        },
      });
    } catch (error) {
      const currentAttempt = job.attemptsMade + 1;
      const maximumAttempts = job.opts.attempts ?? 1;

      const isFinalAttempt =
        currentAttempt >= maximumAttempts;

      this.logger.error(
        `Document ${documentId} failed on attempt ${currentAttempt}/${maximumAttempts}.`,
        error instanceof Error ? error.stack : String(error),
      );

      try {
        await this.prisma.knowledgeDocument.update({
          where: { id: documentId },
          data: {
            processingStatus: isFinalAttempt
              ? 'FAILED'
              : 'PENDING',
            processingError: isFinalAttempt
              ? 'Unable to process document embeddings.'
              : null,
          },
        });
      } catch (statusError) {
        this.logger.error(
          `Unable to update processing status for ${documentId}.`,
          statusError instanceof Error
            ? statusError.stack
            : String(statusError),
        );
      }

      // Rethrowing allows BullMQ to perform its configured retries.
      throw error;
    }
  }

  async onModuleDestroy() {
    await this.worker.close();

    this.logger.log('Knowledge processing worker closed.');
  }
}
