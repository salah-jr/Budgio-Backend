import { Controller, Post, Body, Res } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { AiAdvisorService } from './ai-advisor.service';
import { GetUser } from '../auth/get-user.decorator';
import { User } from '../entities/user.entity';
import { GetAdviceDto, ChatMessageDto } from './dto/create-ai-advisor.dto';

@ApiTags('AI Advisor')
@Controller('ai-advisor')
export class AiAdvisorController {
  constructor(private readonly aiAdvisorService: AiAdvisorService) {}

  @Post('advice')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get AI-generated financial advice' })
  @ApiResponse({
    status: 200,
    description: 'AI-generated financial advice based on user input',
    schema: {
      type: 'object',
      properties: {
        advice: { type: 'string' },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Text input is required',
  })
  @ApiResponse({
    status: 500,
    description: 'Failed to generate response from AI',
  })
  async getAdvice(@Body() dto: GetAdviceDto) {
    const advice = await this.aiAdvisorService.getAdvice(dto.text);
    return { advice };
  }

  @Post('chat')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Stream chat responses from AI Advisor' })
  @ApiResponse({
    status: 200,
    description: 'Server-Sent Events stream with AI responses',
    schema: {
      type: 'object',
      properties: {
        sessionId: { type: 'string' },
        text: { type: 'string' },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Message is required',
  })
  @ApiResponse({
    status: 404,
    description: 'Chat session or user not found',
  })
  async chat(
    @GetUser() user: User,
    @Body() dto: ChatMessageDto,
    @Res() res: Response,
  ) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const { stream, sessionId: newSessionId } =
      await this.aiAdvisorService.chat(user.id, dto.message, dto.sessionId);

    res.write(`data: ${JSON.stringify({ sessionId: newSessionId })}\n\n`);

    let fullResponse = '';

    for await (const chunk of stream as AsyncGenerator<
      { text: string },
      void,
      unknown
    >) {
      const text = chunk.text || '';
      fullResponse += text;
      res.write(`data: ${JSON.stringify({ text })}\n\n`);
    }

    await this.aiAdvisorService.saveAiResponse(newSessionId, fullResponse);

    res.write('data: [DONE]\n\n');
    res.end();
  }
}
