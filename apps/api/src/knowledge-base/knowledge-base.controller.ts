import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Req,
  UseGuards,
  BadRequestException,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';

import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedRequest } from '../auth/authenticated-request.js';
import { KnowledgeBaseService } from './knowledge-base.service.js';

@Controller('knowledge-base')
@UseGuards(JwtAuthGuard)
export class KnowledgeBaseController {
  constructor(
    private readonly knowledgeBaseService: KnowledgeBaseService,
  ) {}

  @Get()
  findAll(@Req() req: AuthenticatedRequest) {
    return this.knowledgeBaseService.findAll(req.user.role);
  }

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
        storage: memoryStorage(),
        limits: {
        fileSize: 5 * 1024 * 1024,
        },
    }),
    )
    upload(
    @UploadedFile() file: Express.Multer.File,
    @Req() req: AuthenticatedRequest,
    ) {
    if (!file) {
        throw new BadRequestException('Please upload a file.');
    }

    return this.knowledgeBaseService.upload(file, req.user.userId, req.user.role);
    }

  @Delete(':id')
  remove(
      @Param('id') id: string,
      @Req() req: AuthenticatedRequest,
  ) {
      return this.knowledgeBaseService.remove(id, req.user.role);
  }

  @Post('search')
  search(
    @Body('query') query: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.knowledgeBaseService.search(query, req.user.role);
  }

  @Post('ask')
  ask(
    @Body('question') question: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.knowledgeBaseService.ask(
      question,
      req.user.role,
    );
  }
}