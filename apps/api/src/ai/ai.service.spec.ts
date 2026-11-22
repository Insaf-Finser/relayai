
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { AiService } from './ai.service.js';

import { vi } from 'vitest';

const { generateContentMock, embedContentMock } = vi.hoisted(() => ({
  generateContentMock: vi.fn(),
  embedContentMock: vi.fn(),
}));

vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = {
      generateContent: generateContentMock,
      embedContent: embedContentMock,
    };
  },
}));

describe('AiService', () => {
  let service: AiService;

  const mockConfigService = {
    getOrThrow: vi.fn().mockReturnValue('test-api-key'),
    get: vi.fn().mockReturnValue('gemini-2.5-flash'),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiService,
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<AiService>(AiService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

    it('generates a first reply using the original request and knowledge context', async () => {
    generateContentMock.mockResolvedValue({
      text: 'Thank you for reporting this issue. Could you share the error message?',
    });

    const result = await service.generateConversationFirstReply(
      'Unable to log in',
      'I cannot access my account even with the correct password.',
      [
        {
          documentTitle: 'Account Troubleshooting',
          content: 'Ask the customer to check their registered email address.',
        },
      ],
    );

    expect(result).toBe(
      'Thank you for reporting this issue. Could you share the error message?',
    );

    expect(generateContentMock).toHaveBeenCalledOnce();

    const request = generateContentMock.mock.calls[0][0];

    expect(request.contents).toContain('Unable to log in');
    expect(request.contents).toContain(
      'I cannot access my account even with the correct password.',
    );
    expect(request.contents).toContain('Account Troubleshooting');
  });

  it('throws an error when first-reply generation fails', async () => {
    generateContentMock.mockRejectedValue(
      new Error('Gemini unavailable'),
    );

    await expect(
      service.generateConversationFirstReply(
        'Unable to log in',
        'I cannot access my account.',
        [],
      ),
    ).rejects.toThrow(
      'Unable to generate the first reply. Please try again.',
    );
  });

    it('generates three conversation reply suggestions', async () => {
    generateContentMock.mockResolvedValue({
      text: JSON.stringify({
        direct: 'Please try resetting your password.',
        clarifying: 'Are you seeing an error after entering your password?',
        empathetic: 'I understand how frustrating this must be. Let us look into it.',
      }),
    });

    const result = await service.generateConversationSuggestions(
      'Unable to log in',
      'I cannot access my account.',
      'The customer cannot log in despite using the correct password. No troubleshooting has been performed yet.',
      [
        {
          senderRole: 'CUSTOMER',
          content: 'I still cannot log in.',
        },
      ],
      [
        {
          documentTitle: 'Account Troubleshooting',
          content: 'Customers can use the password reset process.',
        },
      ],
    );

    expect(result).toEqual({
      direct: 'Please try resetting your password.',
      clarifying: 'Are you seeing an error after entering your password?',
      empathetic: 'I understand how frustrating this must be. Let us look into it.',
    });

    expect(generateContentMock).toHaveBeenCalledOnce();

    const request = generateContentMock.mock.calls[0][0];

    expect(request.contents).toContain('The customer cannot log in');
    expect(request.contents).toContain('I still cannot log in.');
    expect(request.contents).toContain('Account Troubleshooting');
    expect(request.config.responseMimeType).toBe('application/json');
  });

  it('rejects invalid JSON returned for conversation suggestions', async () => {
    generateContentMock.mockResolvedValue({
      text: 'This is not valid JSON.',
    });

    await expect(
      service.generateConversationSuggestions(
        'Unable to log in',
        'I cannot access my account.',
        'The customer cannot log in.',
        [
          {
            senderRole: 'CUSTOMER',
            content: 'I still cannot log in.',
          },
        ],
        [],
      ),
    ).rejects.toThrow(
      'Unable to generate reply suggestions. Please try again.',
    );
  });

  it('throws an error when conversation suggestion generation fails', async () => {
    generateContentMock.mockRejectedValue(
      new Error('Gemini unavailable'),
    );

    await expect(
      service.generateConversationSuggestions(
        'Unable to log in',
        'I cannot access my account.',
        'The customer cannot log in.',
        [
          {
            senderRole: 'CUSTOMER',
            content: 'I still cannot log in.',
          },
        ],
        [],
      ),
    ).rejects.toThrow(
      'Unable to generate reply suggestions. Please try again.',
    );
  });
});
