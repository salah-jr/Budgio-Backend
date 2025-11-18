import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AiAdvisorService } from './ai-advisor.service';
import { AiAdvisorController } from './ai-advisor.controller';

@Module({
  imports: [ConfigModule],
  controllers: [AiAdvisorController],
  providers: [AiAdvisorService],
})
export class AiAdvisorModule {}
