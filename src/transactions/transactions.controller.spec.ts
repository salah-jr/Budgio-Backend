import { Test, TestingModule } from '@nestjs/testing';
import { TransactionsController } from './transactions.controller';
import { TransactionsService } from './transactions.service';
import { AuthGuard } from '../auth/auth.guard';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { GetUser } from '../auth/get-user.decorator';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import { AuthProvider, User } from '../entities/user.entity';
import {
  Transaction,
  TransactionSource,
  TransactionType,
} from '../entities/transaction.entity';

jest.mock('uuid', () => ({ v4: () => 'mock-uuid' }));

const mockTransactionsService = {
  create: jest.fn(),
  findAll: jest.fn(),
  findOne: jest.fn(),
  update: jest.fn(),
  remove: jest.fn(),
};

const mockUser = new User(
  'test@test.com',
  'Test User',
  AuthProvider.EMAIL,
  undefined,
  'password',
);
mockUser.id = 'user-id';

describe('TransactionsController', () => {
  let controller: TransactionsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TransactionsController],
      providers: [
        {
          provide: TransactionsService,
          useValue: mockTransactionsService,
        },
      ],
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<TransactionsController>(TransactionsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should create a transaction', async () => {
      const createTransactionDto: CreateTransactionDto = {
        amount: 100,
        currency: 'USD',
        date: new Date().toISOString(),
        source: TransactionSource.MANUAL,
        title: 'Test Transaction',
        type: TransactionType.EXPENSE,
      };
      const transaction = new Transaction(
        mockUser,
        TransactionType.EXPENSE,
        'title',
        100,
        'USD',
        new Date(),
        TransactionSource.MANUAL,
      );
      mockTransactionsService.create.mockResolvedValue(transaction);

      const result = await controller.create(createTransactionDto, mockUser);

      expect(mockTransactionsService.create).toHaveBeenCalledWith(
        createTransactionDto,
        mockUser.id,
      );
      expect(result).toEqual(transaction);
    });
  });

  describe('findAll', () => {
    it('should return an array of transactions', async () => {
      const transactions = [
        new Transaction(
          mockUser,
          TransactionType.EXPENSE,
          'title',
          100,
          'USD',
          new Date(),
          TransactionSource.MANUAL,
        ),
      ];
      mockTransactionsService.findAll.mockResolvedValue(transactions);

      const result = await controller.findAll(mockUser);

      expect(mockTransactionsService.findAll).toHaveBeenCalledWith(
        mockUser.id,
        {
          limit: undefined,
          startDate: undefined,
          endDate: undefined,
          type: undefined,
          search: undefined,
          categoryId: undefined,
        },
      );
      expect(result).toEqual(transactions);
    });
  });

  describe('findOne', () => {
    it('should return a transaction', async () => {
      const id = 'transaction-id';
      const transaction = new Transaction(
        mockUser,
        TransactionType.EXPENSE,
        'title',
        100,
        'USD',
        new Date(),
        TransactionSource.MANUAL,
      );
      mockTransactionsService.findOne.mockResolvedValue(transaction);

      const result = await controller.findOne(id, mockUser);

      expect(mockTransactionsService.findOne).toHaveBeenCalledWith(
        id,
        mockUser.id,
      );
      expect(result).toEqual(transaction);
    });
  });

  describe('update', () => {
    it('should update a transaction', async () => {
      const id = 'transaction-id';
      const updateTransactionDto: UpdateTransactionDto = {
        title: 'Updated Title',
      };
      const transaction = new Transaction(
        mockUser,
        TransactionType.EXPENSE,
        'title',
        100,
        'USD',
        new Date(),
        TransactionSource.MANUAL,
      );
      mockTransactionsService.update.mockResolvedValue(transaction);

      const result = await controller.update(
        id,
        updateTransactionDto,
        mockUser,
      );

      expect(mockTransactionsService.update).toHaveBeenCalledWith(
        id,
        updateTransactionDto,
        mockUser.id,
      );
      expect(result).toEqual(transaction);
    });
  });

  describe('remove', () => {
    it('should remove a transaction', async () => {
      const id = 'transaction-id';
      mockTransactionsService.remove.mockResolvedValue(undefined);

      await controller.remove(id, mockUser);

      expect(mockTransactionsService.remove).toHaveBeenCalledWith(
        id,
        mockUser.id,
      );
    });
  });
});
