import {
  Injectable,
  Logger,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import type { ConnectionOptions } from 'bullmq';

export const KNOWLEDGE_PROCESSING_QUEUE =
  'knowledge-processing';

export interface ProcessKnowledgeDocumentJob {
  documentId: string;
}

@Injectable()
export class KnowledgeProcessingQueue implements OnModuleDestroy {
  private readonly logger = new Logger(
    KnowledgeProcessingQueue.name,
  );

  private readonly queue: Queue<ProcessKnowledgeDocumentJob>;

  constructor(configService: ConfigService) {
    const redisUrl = configService.get<string>('REDIS_URL');

    if (!redisUrl) {
      throw new Error('REDIS_URL is not configured.');
    }

    const parsedUrl = new URL(redisUrl);

    const connection: ConnectionOptions = {
      host: parsedUrl.hostname,
      port: Number(parsedUrl.port || 6379),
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

    this.queue = new Queue<ProcessKnowledgeDocumentJob>(
      KNOWLEDGE_PROCESSING_QUEUE,
      {
        connection,
        defaultJobOptions: {
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 2000,
          },
          removeOnComplete: {
            age: 24 * 60 * 60,
            count: 1000,
          },
          removeOnFail: {
            age: 7 * 24 * 60 * 60,
          },
        },
      },
    );

    this.logger.log(
      `Queue "${KNOWLEDGE_PROCESSING_QUEUE}" initialized.`,
    );
  }

  async addDocumentProcessingJob(documentId: string) {
    return this.queue.add(
      'process-document',
      { documentId },
      {
        jobId: `knowledge-document-${documentId}`,
      },
    );
  }

  async onModuleDestroy() {
    await this.queue.close();
    this.logger.log('Knowledge processing queue closed.');
  }
}
