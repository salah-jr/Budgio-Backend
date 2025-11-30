import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { AiAdvisorService } from './ai-advisor.service';
import { ConfigService } from '@nestjs/config';
import { ReportsService } from '../reports/reports.service';
import { EntityManager } from '@mikro-orm/postgresql';
import { getRepositoryToken } from '@mikro-orm/nestjs';
import { ChatSession } from '../entities/chat-session.entity';
import { ChatMessage } from '../entities/chat-message.entity';

jest.mock('@google/genai', () => {
  return {
    GoogleGenAI: jest.fn().mockImplementation(() => ({
      models: {
        generateContent: jest.fn().mockResolvedValue({
          text: 'This is AI-generated advice about saving money.',
        }),
      },
    })),
  };
});

describe('AiAdvisorService', () => {
  let service: AiAdvisorService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiAdvisorService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue('test-api-key'),
          },
        },
        {
          provide: ReportsService,
          useValue: {
            getReport: jest.fn().mockResolvedValue({
              month: new Date(),
              totalIncome: 5000,
              totalSpent: 2000,
              spendingBudget: 3000,
              unallocatedCash: 1000,
              categoryBreakdown: {},
            }),
          },
        },
        {
          provide: EntityManager,
          useValue: {
            findOne: jest.fn().mockResolvedValue({
              id: 'user-123',
              defaultCurrency: 'USD',
            }),
            persist: jest.fn(),
            flush: jest.fn(),
            persistAndFlush: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(ChatSession),
          useValue: {
            findOne: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(ChatMessage),
          useValue: {
            create: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<AiAdvisorService>(AiAdvisorService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getAdvice', () => {
    it('should return AI-generated advice for given text', async () => {
      const inputText = 'How can I save money?';

      const result = await service.getAdvice(inputText);

      expect(result).toBeDefined();
      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(0);
    });

    it('should handle empty text input', async () => {
      const inputText = '';

      await expect(service.getAdvice(inputText)).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});
