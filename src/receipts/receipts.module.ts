import { Module } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { ReceiptsController } from './receipts.controller';
import { Receipt } from '../entities/receipt.entity';
import { AiAdvisorModule } from '../ai-advisor/ai-advisor.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';

@Module({
  imports: [
    MikroOrmModule.forFeature([Receipt]),
    AiAdvisorModule,
    SubscriptionsModule,
  ],
  controllers: [ReceiptsController],
})
export class ReceiptsModule {}
