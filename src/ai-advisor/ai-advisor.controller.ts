import { Controller, Post, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AiAdvisorService } from './ai-advisor.service';
import { GetAdviceDto } from './dto/create-ai-advisor.dto';

@ApiTags('ai-advisor')
@Controller('ai-advisor')
export class AiAdvisorController {
  constructor(private readonly aiAdvisorService: AiAdvisorService) {}

  @Post('advice')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get AI-generated financial advice' })
  @ApiResponse({
    status: 201,
    description: 'Returns AI-generated advice based on the input text',
    schema: {
      type: 'object',
      properties: {
        advice: {
          type: 'string',
          example: 'Here are some tips to save money on groceries...',
        },
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  async getAdvice(@Body() getAdviceDto: GetAdviceDto) {
    const advice = await this.aiAdvisorService.getAdvice(getAdviceDto.text);
    return { advice };
  }
}
