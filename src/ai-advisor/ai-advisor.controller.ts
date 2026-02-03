import {
  Controller,
  Post,
  Body,
  Res,
  BadRequestException,
  Get,
  Param,
  Delete,
  Patch,
} from '@nestjs/common';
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
import {
  GetAdviceDto,
  ChatMessageDto,
  ProcessSmsDto,
} from './dto/create-ai-advisor.dto';
import { EntityManager } from '@mikro-orm/postgresql';
import { Category } from '../entities/category.entity';

@ApiTags('AI Advisor')
@Controller('ai-advisor')
export class AiAdvisorController {
  constructor(
    private readonly aiAdvisorService: AiAdvisorService,
    private readonly em: EntityManager,
  ) {}

  @Post('process-sms')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Process SMS text to extract transaction details' })
  @ApiResponse({ status: 200, description: 'Extracted transaction details' })
  async processSms(@GetUser() user: User, @Body() dto: ProcessSmsDto) {
    try {
      const categories = await this.em.find(Category, {
        user: { id: user.id },
      });
      const mappedCategories = categories.map((c) => ({
        id: c.id,
        name: c.name,
      }));

      return await this.aiAdvisorService.processSms(
        dto.text,
        user.defaultCurrency,
        mappedCategories,
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to process SMS';
      throw new BadRequestException(message);
    }
  }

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
    try {
      const advice = await this.aiAdvisorService.getAdvice(dto.text);
      return { advice };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Failed to get AI advice';

      const errObj = error as Record<string, unknown>;
      const errorCode = errObj.code;
      const errorStatus = errObj.status;

      if (
        errorCode === 429 ||
        errorStatus === 429 ||
        (typeof errorMessage === 'string' &&
          (errorMessage.toLowerCase().includes('quota') ||
            errorMessage.toLowerCase().includes('resource_exhausted') ||
            errorMessage.toLowerCase().includes('rate limit')))
      ) {
        throw new BadRequestException(
          'AI service quota exceeded. Please try again later or contact support.',
        );
      }

      if (
        typeof errorMessage === 'string' &&
        (errorMessage.toLowerCase().includes('api key') ||
          errorMessage.toLowerCase().includes('authentication'))
      ) {
        throw new BadRequestException(
          'AI service configuration error. Please contact support.',
        );
      }

      throw new BadRequestException(
        'Failed to generate advice. Please try again.',
      );
    }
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

    try {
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
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : 'Failed to generate chat response';

      const errObj = error as Record<string, unknown>;
      const errorCode = errObj.code;
      const errorStatus = errObj.status;

      let userFriendlyMessage =
        'Failed to generate response. Please try again.';

      if (
        errorCode === 429 ||
        errorStatus === 429 ||
        (typeof errorMessage === 'string' &&
          (errorMessage.toLowerCase().includes('quota') ||
            errorMessage.toLowerCase().includes('resource_exhausted') ||
            errorMessage.toLowerCase().includes('rate limit')))
      ) {
        userFriendlyMessage =
          'AI service quota exceeded. Please try again later or contact support.';
      } else if (
        typeof errorMessage === 'string' &&
        (errorMessage.toLowerCase().includes('api key') ||
          errorMessage.toLowerCase().includes('authentication'))
      ) {
        userFriendlyMessage =
          'AI service configuration error. Please contact support.';
      }

      res.write(`data: ${JSON.stringify({ error: userFriendlyMessage })}\n\n`);
      res.write('data: [DONE]\n\n');
      res.end();
      return;
    }
  }

  @Get('sessions')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all chat sessions for the current user' })
  @ApiResponse({
    status: 200,
    description: 'List of chat sessions',
  })
  async getChatSessions(@GetUser() user: User) {
    return this.aiAdvisorService.getChatSessions(user.id);
  }

  @Get('sessions/:sessionId')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get a specific chat session with all messages' })
  @ApiResponse({
    status: 200,
    description: 'Chat session with messages',
  })
  @ApiResponse({
    status: 404,
    description: 'Chat session not found',
  })
  async getChatSession(
    @GetUser() user: User,
    @Param('sessionId') sessionId: string,
  ) {
    return this.aiAdvisorService.getChatSession(sessionId, user.id);
  }

  @Patch('sessions/:sessionId/title')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update chat session title' })
  @ApiResponse({
    status: 200,
    description: 'Session title updated',
  })
  @ApiResponse({
    status: 404,
    description: 'Chat session not found',
  })
  async updateSessionTitle(
    @GetUser() user: User,
    @Param('sessionId') sessionId: string,
    @Body() body: { title: string },
  ) {
    return this.aiAdvisorService.updateChatSessionTitle(
      sessionId,
      user.id,
      body.title,
    );
  }

  @Delete('sessions/:sessionId')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a chat session' })
  @ApiResponse({
    status: 200,
    description: 'Session deleted successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Chat session not found',
  })
  async deleteSession(
    @GetUser() user: User,
    @Param('sessionId') sessionId: string,
  ) {
    return this.aiAdvisorService.deleteChatSession(sessionId, user.id);
  }

  @Post('sessions/:sessionId/generate-title')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Generate an AI title for the chat session' })
  @ApiResponse({
    status: 200,
    description: 'Title generated successfully',
  })
  async generateTitle(@Param('sessionId') sessionId: string) {
    const title = await this.aiAdvisorService.generateSessionTitle(sessionId);
    return { title };
  }
}
