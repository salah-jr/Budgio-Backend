import { Module } from '@nestjs/common';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { ExportsService } from './exports.service';
import { ExportsController } from './exports.controller';
import { Transaction } from '../entities/transaction.entity';
import { ExportLog } from '../entities/export-log.entity';

@Module({
  imports: [MikroOrmModule.forFeature([Transaction, ExportLog])],
  controllers: [ExportsController],
  providers: [ExportsService],
})
export class ExportsModule {}
