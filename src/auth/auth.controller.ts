import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Request as NestRequest,
  UseGuards,
  Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from './auth.guard';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { AuthGuard as PassportAuthGuard } from '@nestjs/passport';
import type { Request, Response } from 'express';
import { User } from '../entities/user.entity';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { GoogleMobileDto } from './dto/google-mobile.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { DeleteAccountDto } from './dto/delete-account.dto';
import { UsersService } from '../users/users.service';

export interface AuthenticatedRequest extends Request {
  user: User & { access_token: string };
}

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private usersService: UsersService,
  ) {}

  @Public()
  @HttpCode(HttpStatus.CREATED)
  @Post('register')
  @ApiOperation({ summary: 'Register a new user' })
  @ApiResponse({ status: 201, description: 'User successfully registered' })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({ status: 409, description: 'Email already exists' })
  register(@Body() registerDto: RegisterDto, @NestRequest() req: Request) {
    const ipAddress = req.ip || req.socket.remoteAddress || '0.0.0.0';
    const userAgent = req.headers['user-agent'];
    return this.authService.register(registerDto, ipAddress, userAgent);
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('login')
  @ApiOperation({ summary: 'Login with email and password' })
  @ApiResponse({ status: 200, description: 'User successfully logged in' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  login(@Body() loginDto: LoginDto, @NestRequest() req: Request) {
    const ipAddress = req.ip || req.socket.remoteAddress || '0.0.0.0';
    const userAgent = req.headers['user-agent'];
    return this.authService.login(loginDto, ipAddress, userAgent);
  }

  @ApiBearerAuth()
  @Get('profile')
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiResponse({
    status: 200,
    description: 'User profile retrieved successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getProfile(@NestRequest() req: AuthenticatedRequest) {
    return this.authService.getUserByEmail(req.user.email);
  }

  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @Post('logout')
  @ApiOperation({ summary: 'Logout current user' })
  @ApiResponse({ status: 200, description: 'User successfully logged out' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async logout(@NestRequest() req: Request) {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    if (token) {
      await this.authService.revokeSessionByToken(token);
    }
    return { message: 'Logged out successfully' };
  }

  @Public()
  @Get('google')
  @UseGuards(PassportAuthGuard('google'))
  @ApiOperation({ summary: 'Initiate Google OAuth login' })
  @ApiResponse({ status: 302, description: 'Redirects to Google OAuth' })
  googleLogin() {}

  @Public()
  @Get('google/callback')
  @UseGuards(PassportAuthGuard('google'))
  @ApiOperation({ summary: 'Google OAuth callback' })
  @ApiResponse({ status: 302, description: 'Redirects to frontend with token' })
  @ApiResponse({ status: 401, description: 'Authentication failed' })
  googleCallback(
    @NestRequest() req: AuthenticatedRequest,
    @Res() res: Response,
  ) {
    const { access_token } = req.user;
    return res.redirect(
      `maal://auth/callback?token=${access_token}`,
    );
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('google/mobile')
  @ApiOperation({ summary: 'Google sign-in from mobile app using ID token' })
  @ApiResponse({ status: 200, description: 'Successfully authenticated' })
  @ApiResponse({ status: 401, description: 'Invalid Google ID token' })
  googleMobile(
    @Body() googleMobileDto: GoogleMobileDto,
    @NestRequest() req: Request,
  ) {
    const ipAddress = req.ip || req.socket.remoteAddress || '0.0.0.0';
    const userAgent = req.headers['user-agent'];
    return this.authService.verifyGoogleIdToken(
      googleMobileDto.idToken,
      ipAddress,
      userAgent,
    );
  }

  // TODO: Re-enable when Apple OAuth credentials are configured
  // @Public()
  // @Get('apple')
  // @UseGuards(PassportAuthGuard('apple'))
  // appleLogin() {}

  // @Public()
  // @Get('apple/callback')
  // @UseGuards(PassportAuthGuard('apple'))
  // appleCallback(
  //   @NestRequest() req: AuthenticatedRequest,
  //   @Res() res: Response,
  // ) {
  //   const { access_token } = req.user;
  //   return res.redirect(`maal://auth/callback?token=${access_token}`);
  // }

  @Public()
  @Throttle({ default: { limit: 3, ttl: 3600000 } })
  @HttpCode(HttpStatus.OK)
  @Post('forgot-password')
  @ApiOperation({ summary: 'Request password reset' })
  @ApiResponse({
    status: 200,
    description: 'Password reset email sent if user exists',
  })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  forgotPassword(@Body() forgotPasswordDto: ForgotPasswordDto) {
    return this.authService.requestPasswordReset(forgotPasswordDto.email);
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('reset-password')
  @ApiOperation({ summary: 'Reset password with token' })
  @ApiResponse({ status: 200, description: 'Password successfully reset' })
  @ApiResponse({ status: 401, description: 'Invalid or expired token' })
  resetPassword(@Body() resetPasswordDto: ResetPasswordDto) {
    return this.authService.resetPassword(
      resetPasswordDto.token,
      resetPasswordDto.newPassword,
    );
  }

  @Public()
  @Throttle({ default: { limit: 3, ttl: 3600000 } })
  @HttpCode(HttpStatus.OK)
  @Post('delete-account')
  @ApiOperation({
    summary: 'Delete account via email and password (web-accessible)',
  })
  @ApiResponse({
    status: 200,
    description: 'Account and all associated data deleted successfully',
  })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  async deleteAccountWeb(@Body() deleteAccountDto: DeleteAccountDto) {
    await this.usersService.deleteAccountByCredentials(
      deleteAccountDto.email,
      deleteAccountDto.password,
    );
    return {
      message:
        'Your account and all associated data have been permanently deleted.',
    };
  }
}
