import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  Optional,
} from '@nestjs/common';

import { PDFParse } from 'pdf-parse';
import type { Express } from 'express';
import { chunkText } from './document-chunker.js';
import { AiService } from '../ai/ai.service.js';
import { KnowledgeProcessingQueue } from './knowledge-processing.queue.js';



import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class KnowledgeBaseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aiService: AiService,
    @Optional() private readonly processingQueue?: KnowledgeProcessingQueue,
  ) {}

  private checkStaffRole(role: string) {
    if (role !== 'AGENT' && role !== 'ADMIN') {
      throw new ForbiddenException(
        'Only agents and admins can manage knowledge documents.',
      );
    }
  }

  private async findSimilarChunks(
    embedding: number[],
    maxDistance: number | null=0.3,
  ) {
    const vector = `[${embedding.join(',')}]`;
    const limit = 5;

        return this.prisma.$queryRaw<
      {
        id: string;
        content: string;
        chunkIndex: number;
        documentId: string;
        documentTitle: string;
        originalName: string;
        distance: number;
      }[]
    >`
      SELECT
        kc."id",
        kc."content",
        kc."chunkIndex",
        kd."id" AS "documentId",
        kd."title" AS "documentTitle",
        kd."originalName",
        kc."embedding" <=> ${vector}::vector AS "distance"
      FROM "KnowledgeChunk" kc
      INNER JOIN "KnowledgeDocument" kd
        ON kd."id" = kc."documentId"
      WHERE kc."embedding" IS NOT NULL
        AND kd."processingStatus" = 'COMPLETED'
        AND (
          ${maxDistance}::float IS NULL
          OR kc."embedding" <=> ${vector}::vector <= ${maxDistance}
        )
      ORDER BY kc."embedding" <=> ${vector}::vector ASC
      LIMIT ${limit}
    `;
  }

  async retrieveRelevantContext(query: string) {
    const cleanedQuery = query.trim();

    if (!cleanedQuery) {
      return [];
    }

    const embedding = await this.aiService.generateEmbedding(cleanedQuery);

    return this.findSimilarChunks(embedding);
  }

  async findAll(role: string) {
    this.checkStaffRole(role);

    return this.prisma.knowledgeDocument.findMany({
      select: {
        id: true,
        title: true,
        originalName: true,
        mimeType: true,
        sizeBytes: true,
        createdAt: true,
        processingStatus: true,
        processingError: true,
        uploadedBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async remove(id: string, role: string) {
    this.checkStaffRole(role);

    const document = await this.prisma.knowledgeDocument.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!document) {
      throw new NotFoundException('Knowledge document not found.');
    }

    await this.prisma.knowledgeDocument.delete({
      where: { id },
    });

    return {
      message: 'Knowledge document deleted successfully.',
      id,
    };
  }

  async upload(
    file: Express.Multer.File,
    uploadedById: string,
    role: string,
  ) {
    this.checkStaffRole(role);

    const extension = file.originalname
      .split('.')
      .pop()
      ?.toLowerCase();

    let extractedText = '';

    if (extension === 'txt') {
      const content = file.buffer.toString('utf-8');

      // Reject binary or invalid UTF-8 content.
      if (content.includes('\u0000')) {
        throw new BadRequestException('Invalid text file.');
      }

      extractedText = content;
    } else if (extension === 'pdf') {
      // Check the PDF file signature.
      const signature = file.buffer.subarray(0, 5).toString();

      if (signature !== '%PDF-') {
        throw new BadRequestException('Invalid PDF file.');
      }

      const parser = new PDFParse({
        data: file.buffer,
      });

      try {
        const result = await parser.getText();
        extractedText = result.text;
      } catch {
        throw new BadRequestException(
          'Unable to extract text from this PDF.',
        );
      } finally {
        await parser.destroy();
      }
    } else {
      throw new BadRequestException(
        'Only PDF and TXT files are supported.',
      );
    }

    extractedText = extractedText.trim();

    if (!extractedText) {
      throw new BadRequestException(
        'The uploaded document contains no extractable text.',
      );
    }

    const title = file.originalname.replace(/\.[^/.]+$/, '');

    const chunks = chunkText(extractedText);

    const document = await this.prisma.$transaction(async (tx) => {
      return tx.knowledgeDocument.create({
        data: {
          title,
          originalName: file.originalname,
          mimeType: file.mimetype,
          sizeBytes: file.size,
          extractedText,
          uploadedById,
          processingStatus: 'PENDING',
          chunks: {
            create: chunks.map((content, chunkIndex) => ({
              chunkIndex,
              content,
              charCount: content.length,
            })),
          },
        },
        select: {
          id: true,
          title: true,
          originalName: true,
          mimeType: true,
          sizeBytes: true,
          createdAt: true,
          processingStatus: true,
          chunks: {
            select: {
              id: true,
              chunkIndex: true,
              charCount: true,
            },
            orderBy: {
              chunkIndex: 'asc',
            },
          },
        },
      });
    });

    try {
      if (!this.processingQueue) {
        throw new Error('Knowledge processing queue is unavailable.');
      }

      await this.processingQueue.addDocumentProcessingJob(document.id);
    } catch {
      try {
        await this.prisma.knowledgeDocument.update({
          where: { id: document.id },
          data: {
            processingStatus: 'FAILED',
            processingError: 'Unable to queue document processing.',
          },
        });
      } catch {
        // Preserve the original queue failure.
      }

      throw new InternalServerErrorException(
        'Document was saved but could not be queued for processing.',
      );
    }

    return document;
  }

  async search(
    query: string,
    role: string,
    maxDistance: number | null = 0.3,
  ) {
    this.checkStaffRole(role);

    const cleanedQuery = query?.trim();

    if (!cleanedQuery) {
      throw new BadRequestException('Please provide a search query.');
    }

    if (cleanedQuery.length > 2000) {
      throw new BadRequestException(
        'Search query must not exceed 2000 characters.',
      );
    }

    // Convert the question into a vector using Gemini.
    const embedding =
      await this.aiService.generateEmbedding(cleanedQuery);

    return this.findSimilarChunks(embedding, maxDistance);
  }


  async ask(question: string, role: string) {
    this.checkStaffRole(role);

    const cleanedQuestion = question?.trim();

    if (!cleanedQuestion) {
      throw new BadRequestException('Please provide a question.');
    }

    if (cleanedQuestion.length > 2000) {
      throw new BadRequestException(
        'Question must not exceed 2000 characters.',
      );
    }

    const embedding =
      await this.aiService.generateEmbedding(cleanedQuestion);

    const chunks = await this.findSimilarChunks(embedding);

    if (chunks.length === 0) {
      return {
        answer: 'No relevant knowledge documents were found.',
        sources: [],
      };
    }

    const answer =
      await this.aiService.generateKnowledgeAnswer(
        cleanedQuestion,
        chunks.map((chunk) => ({
          documentTitle: chunk.documentTitle,
          content: chunk.content,
        })),
      );

    return {
      question: cleanedQuestion,
      answer,
      sources: chunks.map((chunk) => ({
        documentId: chunk.documentId,
        documentTitle: chunk.documentTitle,
        chunkId: chunk.id,
        distance: chunk.distance,
      })),
    };
  }

}