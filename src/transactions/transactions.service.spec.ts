import { Test, TestingModule } from '@nestjs/testing';
import { TransactionsService } from './transactions.service';
import { getRepositoryToken } from '@mikro-orm/nestjs';
import { EntityManager } from '@mikro-orm/core';
import {
  Transaction,
  TransactionSource,
  TransactionType,
} from '../entities/transaction.entity';
import { User } from '../entities/user.entity';
import { NotFoundException } from '@nestjs/common';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';

jest.mock('uuid', () => ({ v4: () => 'mock-uuid' }));

const mockTransactionRepository = {
  create: jest.fn(),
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
        date: new Date(),
        source: TransactionSource.MANUAL,
        title: 'Test Transaction',
        type: TransactionType.EXPENSE,
      };
      const userId = 'user-id';
      const user = new User('test@test.com', 'password');
      const transaction = new Transaction(
        user,
        TransactionType.EXPENSE,
        'title',
        100,
        'USD',
        new Date(),
        TransactionSource.MANUAL,
      );

      mockEntityManager.findOne.mockResolvedValue(user);
      mockTransactionRepository.create.mockReturnValue(transaction);
      mockEntityManager.persistAndFlush.mockResolvedValue(undefined);

      const result = await service.create(createTransactionDto, userId);

      expect(mockEntityManager.findOne).toHaveBeenCalledWith(User, {
        id: userId,
      });

      expect(mockTransactionRepository.create).toHaveBeenCalledWith({
        ...createTransactionDto,
        user,
      });

      expect(mockEntityManager.persistAndFlush).toHaveBeenCalledWith(
        transaction,
      );
      expect(result).toEqual(transaction);
    });

    it('should throw NotFoundException if user not found', async () => {
      const createTransactionDto: CreateTransactionDto = {
        amount: 100,
        currency: 'USD',
        date: new Date(),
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
          new User('test@test.com', 'password'),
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

      expect(mockTransactionRepository.find).toHaveBeenCalledWith({
        user: { id: userId },
      });
      expect(result).toEqual(transactions);
    });
  });

  describe('findOne', () => {
    it('should return a transaction', async () => {
      const id = 'transaction-id';
      const userId = 'user-id';
      const transaction = new Transaction(
        new User('test@test.com', 'password'),
        TransactionType.EXPENSE,
        'title',
        100,
        'USD',
        new Date(),
        TransactionSource.MANUAL,
      );
      mockTransactionRepository.findOne.mockResolvedValue(transaction);

      const result = await service.findOne(id, userId);

      expect(mockTransactionRepository.findOne).toHaveBeenCalledWith({
        id,
        user: { id: userId },
      });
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
        new User('test@test.com', 'password'),
        TransactionType.EXPENSE,
        'title',
        100,
        'USD',
        new Date(),
        TransactionSource.MANUAL,
      );

      jest.spyOn(service, 'findOne').mockResolvedValue(transaction);
      mockEntityManager.flush.mockResolvedValue(undefined);

      const result = await service.update(id, updateTransactionDto, userId);

      expect(service.findOne).toHaveBeenCalledWith(id, userId);

      expect(mockTransactionRepository.assign).toHaveBeenCalledWith(
        transaction,
        updateTransactionDto,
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
        new User('test@test.com', 'password'),
        TransactionType.EXPENSE,
        'title',
        100,
        'USD',
        new Date(),
        TransactionSource.MANUAL,
      );

      jest.spyOn(service, 'findOne').mockResolvedValue(transaction);
      mockEntityManager.removeAndFlush.mockResolvedValue(undefined);

      await service.remove(id, userId);

      expect(service.findOne).toHaveBeenCalledWith(id, userId);

      expect(mockEntityManager.removeAndFlush).toHaveBeenCalledWith(
        transaction,
      );
    });
  });
});
