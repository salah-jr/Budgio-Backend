import { Module, forwardRef } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AiAdvisorService } from './ai-advisor.service';
import { AiAdvisorController } from './ai-advisor.controller';
import { ReportsModule } from '../reports/reports.module';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { ChatSession } from '../entities/chat-session.entity';
import { ChatMessage } from '../entities/chat-message.entity';

@Module({
  imports: [
    ConfigModule,
    forwardRef(() => ReportsModule),
    MikroOrmModule.forFeature([ChatSession, ChatMessage]),
  ],
  controllers: [AiAdvisorController],
  providers: [AiAdvisorService],
  exports: [AiAdvisorService],
})
export class AiAdvisorModule {}
