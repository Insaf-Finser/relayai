
import { Test, TestingModule } from '@nestjs/testing';
import { KnowledgeBaseController } from './knowledge-base.controller.js';
import { KnowledgeBaseService } from './knowledge-base.service.js';

describe('KnowledgeBaseController', () => {
  let controller: KnowledgeBaseController;

  const mockKnowledgeBaseService = {
    findAll: vi.fn(),
    remove: vi.fn(),
    upload: vi.fn(),
    search: vi.fn(),
    ask: vi.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [KnowledgeBaseController],
      providers: [
        {
          provide: KnowledgeBaseService,
          useValue: mockKnowledgeBaseService,
        },
      ],
    }).compile();

    controller = module.get<KnowledgeBaseController>(
      KnowledgeBaseController,
    );
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
