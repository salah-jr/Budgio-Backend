import { Module } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { IncomeService } from './income.service';
import { IncomeController } from './income.controller';
import { Income } from '../entities/income.entity';

@Module({
  imports: [MikroOrmModule.forFeature([Income])],
  controllers: [IncomeController],
  providers: [IncomeService],
})
export class IncomeModule {}
