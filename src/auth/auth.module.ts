import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { UsersModule } from '../users/users.module';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { GoogleStrategy } from './strategies/google.strategy';
// TODO: Re-enable when Apple OAuth credentials are configured
// import { AppleStrategy } from './strategies/apple.strategy';
import { MailModule } from '../mail/mail.module';
import { PasswordResetToken } from '../entities/password-reset-token.entity';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { SessionModule } from './session.module';
import { SessionService } from './session.service';

@Module({
  imports: [
    UsersModule,
    ConfigModule,
    JwtModule.registerAsync({
      global: true,
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET'),
        signOptions: { expiresIn: '30d' },
      }),
    }),
    MailModule,
    MikroOrmModule.forFeature([PasswordResetToken]),
    SessionModule,
  ],
  providers: [
    AuthService,
    GoogleStrategy,
    // AppleStrategy,
    SessionService,
    {
      provide: 'APP_GUARD',
      useClass: AuthGuard,
    },
  ],
  controllers: [AuthController],
  exports: [AuthService],
})
export class AuthModule {}
