import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UsersService } from '../users/users.service';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { OAuth2Client } from 'google-auth-library';
import { AuthProvider, User } from '../entities/user.entity';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { MailService } from '../mail/mail.service';
import { PasswordResetToken } from '../entities/password-reset-token.entity';
import { EntityManager } from '@mikro-orm/core';
import { SessionService } from './session.service';

@Injectable()
export class AuthService {
  private googleClient: OAuth2Client;

  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private mailService: MailService,
    private em: EntityManager,
    private sessionService: SessionService,
    private configService: ConfigService,
  ) {
    this.googleClient = new OAuth2Client();
  }

  async register(
    registerDto: RegisterDto,
    ipAddress: string,
    userAgent?: string,
  ): Promise<{ access_token: string; user: User }> {
    const hashedPassword = await bcrypt.hash(registerDto.password, 10);

    const user = await this.usersService.create(
      registerDto.name,
      registerDto.email,
      hashedPassword,
    );

    const payload = { sub: user.id, email: user.email };
    const access_token = await this.jwtService.signAsync(payload);

    await this.mailService.sendUserConfirmation(user.email, access_token);

    await this.sessionService.createSession(
      user,
      access_token,
      ipAddress,
      userAgent,
    );

    return {
      access_token,
      user,
    };
  }

  async login(
    loginDto: LoginDto,
    ipAddress: string,
    userAgent?: string,
  ): Promise<{ access_token: string; user: User }> {
    const user = await this.usersService.findByEmail(loginDto.email);

    if (!user || !user.password) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(
      loginDto.password,
      user.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const payload = { sub: user.id, email: user.email };
    const access_token = await this.jwtService.signAsync(payload);

    await this.sessionService.createSession(
      user,
      access_token,
      ipAddress,
      userAgent,
    );

    return {
      access_token,
      user,
    };
  }

  async getUserByEmail(email: string): Promise<User> {
    const user = await this.usersService.findByEmail(email);

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    return user;
  }

  async validateOAuthUser(
    provider: AuthProvider,
    providerId: string,
    email: string,
    name: string,
    ipAddress: string,
    userAgent?: string,
  ): Promise<{ access_token: string; user: Partial<User> }> {
    let user = await this.usersService.findByProviderAndProviderId(
      provider,
      providerId,
    );

    if (!user) {
      user = await this.usersService.findByEmail(email);

      if (user) {
        throw new UnauthorizedException(
          'Email already registered with a different authentication method',
        );
      }

      user = await this.usersService.create(
        name,
        email,
        undefined,
        provider,
        providerId,
      );
    }

    const payload = { sub: user.id, email: user.email };
    const access_token = await this.jwtService.signAsync(payload);

    await this.sessionService.createSession(
      user,
      access_token,
      ipAddress,
      userAgent,
    );

    return {
      access_token,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
      },
    };
  }

  async verifyGoogleIdToken(
    idToken: string,
    ipAddress: string,
    userAgent?: string,
  ): Promise<{ access_token: string; user: Partial<User> }> {
    const mobileClientId = this.configService.get<string>(
      'GOOGLE_MOBILE_CLIENT_ID',
    );

    try {
      const ticket = await this.googleClient.verifyIdToken({
        idToken,
        audience: mobileClientId,
      });

      const payload = ticket.getPayload();
      if (!payload || !payload.email) {
        throw new UnauthorizedException('Invalid Google ID token');
      }

      return this.validateOAuthUser(
        AuthProvider.GOOGLE,
        payload.sub,
        payload.email,
        payload.name || payload.email.split('@')[0],
        ipAddress,
        userAgent,
      );
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      throw new UnauthorizedException('Invalid Google ID token');
    }
  }

  async requestPasswordReset(email: string): Promise<{ message: string }> {
    const user = await this.usersService.findByEmail(email);

    if (!user) {
      return {
        message: 'If the email exists, a password reset link has been sent.',
      };
    }

    const crypto = await import('crypto');
    const token = crypto.randomBytes(32).toString('hex');

    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 1);

    const resetToken = new PasswordResetToken(token, user, expiresAt);
    await this.em.persistAndFlush(resetToken);

    const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password?token=${token}`;
    await this.mailService.sendPasswordResetEmail(
      user.email,
      user.fullName,
      resetUrl,
    );

    return {
      message: 'If the email exists, a password reset link has been sent.',
    };
  }

  async resetPassword(
    token: string,
    newPassword: string,
  ): Promise<{ message: string }> {
    const resetToken = await this.em.findOne(
      PasswordResetToken,
      { token },
      { populate: ['user'] },
    );

    if (!resetToken) {
      throw new UnauthorizedException('Invalid or expired reset token');
    }

    if (resetToken.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid or expired reset token');
    }

    if (resetToken.used) {
      throw new UnauthorizedException('This reset token has already been used');
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    resetToken.user.password = hashedPassword;
    resetToken.used = true;

    await this.em.persistAndFlush([resetToken.user, resetToken]);

    return { message: 'Password has been reset successfully' };
  }

  async revokeSessionByToken(token: string): Promise<void> {
    await this.sessionService.revokeSessionByToken(token);
  }
}
