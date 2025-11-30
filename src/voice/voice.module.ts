import { Module } from '@nestjs/common';
import { VoiceController } from './voice.controller';
import { AiAdvisorModule } from '../ai-advisor/ai-advisor.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';

@Module({
  imports: [AiAdvisorModule, SubscriptionsModule],
  controllers: [VoiceController],
})
export class VoiceModule {}
