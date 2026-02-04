import { Test, TestingModule } from '@nestjs/testing';
import { AuthController, AuthenticatedRequest } from './auth.controller';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { AuthGuard } from './auth.guard';
import { JwtService } from '@nestjs/jwt';
import { AuthProvider, User } from '../entities/user.entity';
import { Request } from 'express';

jest.mock('uuid', () => ({ v4: () => 'mock-uuid' }));

describe('AuthController', () => {
  let controller: AuthController;
  let authService: AuthService;

  const mockAuthService = {
    register: jest.fn(),
    login: jest.fn(),
    getUserByEmail: jest.fn(),
    revokeSessionByToken: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: mockAuthService },
        {
          provide: AuthGuard,
          useValue: { canActivate: jest.fn(() => true) },
        },
        {
          provide: JwtService,
          useValue: { signAsync: jest.fn(() => 'test_token') },
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
    authService = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('register', () => {
    it('should register a new user', async () => {
      const registerDto: RegisterDto = {
        name: 'Test User',
        email: 'test@example.com',
        password: 'password',
      };
      const user = new User(
        'test@example.com',
        'Test User',
        AuthProvider.EMAIL,
        undefined,
        'hashed_password',
      );
      user.id = '1';
      const result = {
        access_token: 'test_token',
        user,
      };
      mockAuthService.register.mockResolvedValue(result);

      const response: typeof result = await controller.register(registerDto, {
        ip: '127.0.0.1',
        socket: { remoteAddress: '127.0.0.1' },
        headers: { 'user-agent': 'jest' },
      } as unknown as Request);

      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(authService.register).toHaveBeenCalledWith(
        registerDto,
        '127.0.0.1',
        'jest',
      );
      expect(response).toBe(result);
    });
  });

  describe('login', () => {
    it('should login a user', async () => {
      const loginDto: LoginDto = {
        email: 'test@example.com',
        password: 'password',
      };
      const user = new User(
        'test@example.com',
        'Test User',
        AuthProvider.EMAIL,
        undefined,
        'hashed_password',
      );
      user.id = '1';
      const result = {
        access_token: 'test_token',
        user,
      };
      mockAuthService.login.mockResolvedValue(result);

      const response: typeof result = await controller.login(loginDto, {
        ip: '127.0.0.1',
        socket: { remoteAddress: '127.0.0.1' },
        headers: { 'user-agent': 'jest' },
      } as unknown as Request);

      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(authService.login).toHaveBeenCalledWith(
        loginDto,
        '127.0.0.1',
        'jest',
      );
      expect(response).toBe(result);
    });
  });

  describe('getProfile', () => {
    it('should return the user profile', () => {
      const req = {
        user: { email: 'test@example.com' },
      } as unknown as AuthenticatedRequest;
      const expected = { id: '1' };
      mockAuthService.getUserByEmail.mockReturnValue(expected);
      const response = controller.getProfile(req);
      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(authService.getUserByEmail).toHaveBeenCalledWith(
        'test@example.com',
      );
      expect(response).toBe(expected);
    });
  });

  describe('logout', () => {
    it('should return a success message', async () => {
      mockAuthService.revokeSessionByToken.mockResolvedValue(undefined);
      const response = await controller.logout({
        headers: { authorization: 'Bearer test_token' },
      } as unknown as Request);
      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(authService.revokeSessionByToken).toHaveBeenCalledWith(
        'test_token',
      );
      expect(response).toEqual({ message: 'Logged out successfully' });
    });
  });
});
