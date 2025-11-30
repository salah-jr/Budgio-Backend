import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository, EntityManager } from '@mikro-orm/postgresql';
import { Transaction } from '../entities/transaction.entity';
import {
  ExportLog,
  ExportType,
  ExportFormat,
} from '../entities/export-log.entity';
import { User } from '../entities/user.entity';
import PDFDocument from 'pdfkit';

@Injectable()
export class ExportsService {
  constructor(
    @InjectRepository(Transaction)
    private readonly transactionRepository: EntityRepository<Transaction>,
    @InjectRepository(ExportLog)
    private readonly exportLogRepository: EntityRepository<ExportLog>,
    private readonly em: EntityManager,
  ) {}

  async exportTransactions(
    userId: string,
    format: 'csv' | 'json' | 'pdf' = 'csv',
  ): Promise<string | Buffer> {
    const transactions = await this.transactionRepository.find(
      { user: { id: userId } },
      { orderBy: { date: 'DESC' }, populate: ['category'] },
    );

    let content: string | Buffer;
    let exportFormat: ExportFormat;

    switch (format) {
      case 'csv':
        content = this.generateCsv(transactions);
        exportFormat = ExportFormat.CSV;
        break;
      case 'json':
        content = JSON.stringify(transactions, null, 2);
        exportFormat = ExportFormat.JSON;
        break;
      case 'pdf':
        content = await this.generatePdf(transactions);
        exportFormat = ExportFormat.PDF;
        break;
      default:
        throw new BadRequestException('Invalid format');
    }

    const user = await this.em.findOne(User, { id: userId });
    if (user) {
      const log = new ExportLog(user, ExportType.TRANSACTIONS, exportFormat);
      await this.em.persistAndFlush(log);
    }

    return content;
  }

  private generateCsv(transactions: Transaction[]): string {
    const header = 'Date,Merchant,Amount,Type,Category,Notes\n';
    const rows = transactions.map((t) => {
      const date = t.date.toISOString().split('T')[0];
      const merchant = this.escapeCsv(t.title || '');
      const amount = t.amount;
      const type = t.type;
      const category = this.escapeCsv(t.category?.name || 'Uncategorized');
      const notes = this.escapeCsv(t.description || '');

      return `${date},${merchant},${amount},${type},${category},${notes}`;
    });
    return header + rows.join('\n');
  }

  private escapeCsv(field: string): string {
    if (field.includes(',') || field.includes('"') || field.includes('\n')) {
      return `"${field.replace(/"/g, '""')}"`;
    }
    return field;
  }

  private async generatePdf(transactions: Transaction[]): Promise<Buffer> {
    return new Promise((resolve) => {
      const doc = new PDFDocument();
      const buffers: Buffer[] = [];

      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => {
        resolve(Buffer.concat(buffers));
      });

      doc.fontSize(20).text('Transaction History', { align: 'center' });
      doc.moveDown();

      transactions.forEach((t) => {
        const date = t.date.toISOString().split('T')[0];
        const amount = `${t.currency} ${t.amount}`;
        const title = t.title || 'No Title';

        doc.fontSize(12).text(`${date} - ${title}`, { continued: true });
        doc.text(amount, { align: 'right' });
        doc
          .fontSize(10)
          .fillColor('gray')
          .text(`${t.category?.name || 'Uncategorized'} | ${t.type}`);
        doc.fillColor('black');
        doc.moveDown(0.5);
      });

      doc.end();
    });
  }
}
