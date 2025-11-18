import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { AiAdvisorService } from './ai-advisor.service';
import { ConfigService } from '@nestjs/config';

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

      await expect(service.getAdvice(inputText)).rejects.toThrow(BadRequestException);
    });
  });
});
