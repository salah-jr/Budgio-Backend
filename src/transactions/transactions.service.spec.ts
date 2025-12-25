import { Test, TestingModule } from '@nestjs/testing';
import { TransactionsService } from './transactions.service';
import { getRepositoryToken } from '@mikro-orm/nestjs';
import { EntityManager } from '@mikro-orm/core';
import {
  Transaction,
  TransactionSource,
  TransactionType,
} from '../entities/transaction.entity';
import { AuthProvider, User } from '../entities/user.entity';
import { NotFoundException } from '@nestjs/common';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import { BudgetsService } from '../budgets/budgets.service';

jest.mock('uuid', () => ({ v4: () => 'mock-uuid' }));

const mockTransactionRepository = {
  assign: jest.fn(),
  find: jest.fn(),
  findOne: jest.fn(),
};

const mockEntityManager = {
  findOne: jest.fn(),
  persistAndFlush: jest.fn(),
  flush: jest.fn(),
  removeAndFlush: jest.fn(),
};

const mockBudgetsService = {
  checkBudgetAlert: jest.fn(),
};

describe('TransactionsService', () => {
  let service: TransactionsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TransactionsService,
        {
          provide: getRepositoryToken(Transaction),
          useValue: mockTransactionRepository,
        },
        {
          provide: EntityManager,
          useValue: mockEntityManager,
        },
        {
          provide: BudgetsService,
          useValue: mockBudgetsService,
        },
      ],
    }).compile();

    service = module.get<TransactionsService>(TransactionsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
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
      const userId = 'user-id';
      const user = new User(
        'test@test.com',
        'Test User',
        AuthProvider.EMAIL,
        undefined,
        'password',
      );
      user.id = userId;

      mockEntityManager.findOne.mockResolvedValue(user);
      mockEntityManager.persistAndFlush.mockResolvedValue(undefined);

      const result = await service.create(createTransactionDto, userId);

      expect(mockEntityManager.findOne).toHaveBeenCalledWith(User, {
        id: userId,
      });
      expect(mockEntityManager.persistAndFlush).toHaveBeenCalledWith(result);
      expect(result.user).toBe(user);
      expect(result.type).toBe(TransactionType.EXPENSE);
      expect(result.title).toBe('Test Transaction');
      expect(result.amount).toBe(100);
      expect(result.currency).toBe('USD');
      expect(result.source).toBe(TransactionSource.MANUAL);
    });

    it('should throw NotFoundException if user not found', async () => {
      const createTransactionDto: CreateTransactionDto = {
        amount: 100,
        currency: 'USD',
        date: new Date().toISOString(),
        source: TransactionSource.MANUAL,
        title: 'Test Transaction',
        type: TransactionType.EXPENSE,
      };
      const userId = 'user-id';

      mockEntityManager.findOne.mockResolvedValue(null);

      await expect(
        service.create(createTransactionDto, userId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAll', () => {
    it('should return an array of transactions', async () => {
      const userId = 'user-id';
      const transactions = [
        new Transaction(
          new User(
            'test@test.com',
            'Test User',
            AuthProvider.EMAIL,
            undefined,
            'password',
          ),
          TransactionType.EXPENSE,
          'title',
          100,
          'USD',
          new Date(),
          TransactionSource.MANUAL,
        ),
      ];
      mockTransactionRepository.find.mockResolvedValue(transactions);

      const result = await service.findAll(userId);

      expect(mockTransactionRepository.find).toHaveBeenCalledWith(
        { user: { id: userId } },
        {
          orderBy: { date: 'DESC' },
          limit: undefined,
          populate: ['category'],
        },
      );
      expect(result).toEqual(transactions);
    });
  });

  describe('findOne', () => {
    it('should return a transaction', async () => {
      const id = 'transaction-id';
      const userId = 'user-id';
      const transaction = new Transaction(
        new User('test@test.com', 'Test User', AuthProvider.EMAIL),
        TransactionType.EXPENSE,
        'title',
        100,
        'USD',
        new Date(),
        TransactionSource.MANUAL,
      );
      mockTransactionRepository.findOne.mockResolvedValue(transaction);

      const result = await service.findOne(id, userId);

      expect(mockTransactionRepository.findOne).toHaveBeenCalledWith(
        {
          id,
          user: { id: userId },
        },
        { populate: ['category'] },
      );
      expect(result).toEqual(transaction);
    });

    it('should throw NotFoundException if transaction not found', async () => {
      const id = 'transaction-id';
      const userId = 'user-id';
      mockTransactionRepository.findOne.mockResolvedValue(null);

      await expect(service.findOne(id, userId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('should update a transaction', async () => {
      const id = 'transaction-id';
      const userId = 'user-id';
      const updateTransactionDto: UpdateTransactionDto = {
        title: 'Updated Title',
      };
      const transaction = new Transaction(
        new User('test@test.com', 'Test User', AuthProvider.EMAIL),
        TransactionType.EXPENSE,
        'title',
        100,
        'USD',
        new Date(),
        TransactionSource.MANUAL,
      );

      const findOneSpy = jest
        .spyOn(service, 'findOne')
        .mockResolvedValue(transaction);
      mockEntityManager.flush.mockResolvedValue(undefined);

      const result = await service.update(id, updateTransactionDto, userId);

      expect(findOneSpy).toHaveBeenCalledWith(id, userId);

      expect(mockTransactionRepository.assign).toHaveBeenCalledWith(
        transaction,
        { title: 'Updated Title' },
      );

      expect(mockEntityManager.flush).toHaveBeenCalled();
      expect(result).toEqual(transaction);
    });
  });

  describe('remove', () => {
    it('should remove a transaction', async () => {
      const id = 'transaction-id';
      const userId = 'user-id';
      const transaction = new Transaction(
        new User('test@test.com', 'Test User', AuthProvider.EMAIL),
        TransactionType.EXPENSE,
        'title',
        100,
        'USD',
        new Date(),
        TransactionSource.MANUAL,
      );

      const findOneSpy = jest
        .spyOn(service, 'findOne')
        .mockResolvedValue(transaction);
      mockEntityManager.removeAndFlush.mockResolvedValue(undefined);

      await service.remove(id, userId);

      expect(findOneSpy).toHaveBeenCalledWith(id, userId);

      expect(mockEntityManager.removeAndFlush).toHaveBeenCalledWith(
        transaction,
      );
    });
  });
});
