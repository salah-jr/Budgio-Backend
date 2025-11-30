import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { AuthGuard } from './auth.guard';
import { JwtService } from '@nestjs/jwt';

jest.mock('uuid', () => ({ v4: () => 'mock-uuid' }));

describe('AuthController', () => {
  let controller: AuthController;
  let authService: AuthService;

  const mockAuthService = {
    register: jest.fn(),
    login: jest.fn(),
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
      const result = {
        access_token: 'test_token',
        user: {
          id: '1',
          name: 'Test User',
          email: 'test@example.com',
          profile_image: '',
        },
      };
      mockAuthService.register.mockResolvedValue(result);

      const response: typeof result = await controller.register(registerDto);

      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(authService.register).toHaveBeenCalledWith(registerDto);
      expect(response).toBe(result);
    });
  });

  describe('login', () => {
    it('should login a user', async () => {
      const loginDto: LoginDto = {
        email: 'test@example.com',
        password: 'password',
      };
      const result = {
        access_token: 'test_token',
        user: {
          id: '1',
          name: 'Test User',
          email: 'test@example.com',
          profile_image: '',
        },
      };
      mockAuthService.login.mockResolvedValue(result);

      const response: typeof result = await controller.login(loginDto);

      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(authService.login).toHaveBeenCalledWith(loginDto);
      expect(response).toBe(result);
    });
  });

  describe('getProfile', () => {
    it('should return the user profile', () => {
      const req = { user: { email: 'test@example.com' } };
      const response = controller.getProfile(req);
      expect(response).toBe(req.user);
    });
  });

  describe('logout', () => {
    it('should return a success message', () => {
      const response = controller.logout();
      expect(response).toEqual({ message: 'Logged out successfully' });
    });
  });
});
