import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { JwtService } from '@nestjs/jwt';
import { UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthProvider, User } from '../entities/user.entity';

jest.mock('uuid', () => ({ v4: () => 'mock-uuid' }));
jest.mock('bcrypt');

describe('AuthService', () => {
  let service: AuthService;
  let usersService: UsersService;
  let jwtService: JwtService;

  const mockUsersService = {
    create: jest.fn(),
    findByEmail: jest.fn(),
    findByProviderAndProviderId: jest.fn(),
  };

  const mockJwtService = {
    signAsync: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: mockUsersService },
        { provide: JwtService, useValue: mockJwtService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    usersService = module.get<UsersService>(UsersService);
    jwtService = module.get<JwtService>(JwtService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('register', () => {
    it('should register a new user and return a token', async () => {
      const registerDto = {
        name: 'Test User',
        email: 'test@example.com',
        password: 'password',
      };
      const hashedPassword = 'hashedPassword';
      const user = new User(
        registerDto.email,
        registerDto.name,
        AuthProvider.EMAIL,
        undefined,
        hashedPassword,
      );
      const token = 'test_token';

      (bcrypt.hash as jest.Mock).mockResolvedValue(hashedPassword);
      mockUsersService.create.mockResolvedValue(user);
      mockJwtService.signAsync.mockResolvedValue(token);

      const result = await service.register(registerDto);

      expect(bcrypt.hash).toHaveBeenCalledWith(registerDto.password, 10);

      expect(usersService.create).toHaveBeenCalledWith(
        registerDto.name,
        registerDto.email,
        hashedPassword,
      );

      expect(jwtService.signAsync).toHaveBeenCalledWith({
        sub: user.id,
        email: user.email,
      });
      expect(result).toEqual({
        access_token: token,
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          profileImage: user.profileImage,
        },
      });
    });
  });

  describe('login', () => {
    it('should login a user and return a token', async () => {
      const loginDto = { email: 'test@example.com', password: 'password' };
      const user = new User(
        loginDto.email,
        'Test User',
        AuthProvider.EMAIL,
        undefined,
        'hashedPassword',
      );
      const token = 'test_token';

      mockUsersService.findByEmail.mockResolvedValue(user);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      mockJwtService.signAsync.mockResolvedValue(token);

      const result = await service.login(loginDto);

      expect(usersService.findByEmail).toHaveBeenCalledWith(loginDto.email);

      expect(bcrypt.compare).toHaveBeenCalledWith(
        loginDto.password,
        user.password,
      );

      expect(jwtService.signAsync).toHaveBeenCalledWith({
        sub: user.id,
        email: user.email,
      });

      expect(result).toEqual({
        access_token: token,
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          profileImage: user.profileImage,
        },
      });
    });

    it('should throw UnauthorizedException for invalid email', async () => {
      const loginDto = { email: 'test@example.com', password: 'password' };
      mockUsersService.findByEmail.mockResolvedValue(null);

      await expect(service.login(loginDto)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw UnauthorizedException for invalid password', async () => {
      const loginDto = { email: 'test@example.com', password: 'password' };
      const user = new User(
        loginDto.email,
        'Test User',
        AuthProvider.EMAIL,
        undefined,
        'hashedPassword',
      );

      mockUsersService.findByEmail.mockResolvedValue(user);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(service.login(loginDto)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('validateOAuthUser', () => {
    it('should create a new user if one does not exist', async () => {
      const provider = AuthProvider.GOOGLE;
      const providerId = '123';
      const email = 'test@example.com';
      const name = 'Test User';
      const user = new User(email, name, provider, providerId);
      const token = 'test_token';

      mockUsersService.findByProviderAndProviderId.mockResolvedValue(null);
      mockUsersService.findByEmail.mockResolvedValue(null);
      mockUsersService.create.mockResolvedValue(user);
      mockJwtService.signAsync.mockResolvedValue(token);

      const result = await service.validateOAuthUser(
        provider,
        providerId,
        email,
        name,
      );

      expect(usersService.findByProviderAndProviderId).toHaveBeenCalledWith(
        provider,
        providerId,
      );

      expect(usersService.findByEmail).toHaveBeenCalledWith(email);

      expect(usersService.create).toHaveBeenCalledWith(
        name,
        email,
        undefined,
        provider,
        providerId,
        undefined,
      );

      expect(jwtService.signAsync).toHaveBeenCalledWith({
        sub: user.id,
        email: user.email,
      });
      expect(result).toEqual({
        access_token: token,
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          profileImage: user.profileImage,
        },
      });
    });

    it('should return an existing user', async () => {
      const provider = AuthProvider.GOOGLE;
      const providerId = '123';
      const email = 'test@example.com';
      const name = 'Test User';
      const user = new User(email, name, provider, providerId);
      const token = 'test_token';

      mockUsersService.findByProviderAndProviderId.mockResolvedValue(user);
      mockJwtService.signAsync.mockResolvedValue(token);

      const result = await service.validateOAuthUser(
        provider,
        providerId,
        email,
        name,
      );

      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(usersService.findByProviderAndProviderId).toHaveBeenCalledWith(
        provider,
        providerId,
      );
      expect(result).toEqual({
        access_token: token,
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          profileImage: user.profileImage,
        },
      });
    });

    it('should throw UnauthorizedException if email is already registered with a different method', async () => {
      const provider = AuthProvider.GOOGLE;
      const providerId = '123';
      const email = 'test@example.com';
      const name = 'Test User';
      const existingUser = new User(
        email,
        name,
        AuthProvider.EMAIL,
        undefined,
        'password',
      );

      mockUsersService.findByProviderAndProviderId.mockResolvedValue(null);
      mockUsersService.findByEmail.mockResolvedValue(existingUser);

      await expect(
        service.validateOAuthUser(provider, providerId, email, name),
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});
