import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';
import { getRepositoryToken } from '@mikro-orm/nestjs';
import { User } from '../entities/user.entity';
import { EntityManager } from '@mikro-orm/core';
import { FileService } from '../storage/file.service';
import { CategoriesService } from '../categories/categories.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';

jest.mock('uuid', () => ({ v4: () => 'mock-uuid' }));

const mockUserRepository = {
  create: jest.fn(),
  findOne: jest.fn(),
};

const mockEntityManager = {
  persistAndFlush: jest.fn(),
};

const mockFileService = {
  deleteUserFile: jest.fn(),
  uploadUserFile: jest.fn(),
  getFileUrl: jest.fn(),
};

const mockCategoriesService = {
  seedPredefinedCategories: jest.fn(),
};

const mockSubscriptionsService = {
  getCurrentSubscription: jest.fn(),
};

describe('UsersService', () => {
  let service: UsersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: getRepositoryToken(User),
          useValue: mockUserRepository,
        },
        {
          provide: EntityManager,
          useValue: mockEntityManager,
        },
        {
          provide: FileService,
          useValue: mockFileService,
        },
        {
          provide: CategoriesService,
          useValue: mockCategoriesService,
        },
        {
          provide: SubscriptionsService,
          useValue: mockSubscriptionsService,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
