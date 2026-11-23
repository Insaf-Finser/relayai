import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { KnowledgeBaseController } from './knowledge-base.controller.js';
import { KnowledgeBaseService } from './knowledge-base.service.js';
import { KnowledgeProcessingQueue } from './knowledge-processing.queue.js';
import { KnowledgeProcessingWorker } from './knowledge-processing.worker.js';

@Module({
  imports: [PrismaModule, AiModule],
  controllers: [KnowledgeBaseController],
  providers: [
    KnowledgeBaseService,
    KnowledgeProcessingQueue,
    KnowledgeProcessingWorker,
  ],
  exports: [KnowledgeBaseService],
})
export class KnowledgeBaseModule {}
