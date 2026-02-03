import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-apple';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '../auth.service';
import { AuthProvider } from '../../entities/user.entity';
import { Request } from 'express';

interface AppleProfile {
  id: string;
  email: string;
  name?: {
    firstName?: string;
    lastName?: string;
  };
}

@Injectable()
export class AppleStrategy extends PassportStrategy(Strategy, 'apple') {
  constructor(
    private configService: ConfigService,
    private authService: AuthService,
  ) {
    super({
      clientID: configService.get<string>('APPLE_CLIENT_ID') || '',
      teamID: configService.get<string>('APPLE_TEAM_ID') || '',
      keyID: configService.get<string>('APPLE_KEY_ID') || '',
      privateKeyString: configService.get<string>('APPLE_PRIVATE_KEY') || '',
      callbackURL: configService.get<string>('APPLE_CALLBACK_URL') || '',
      scope: ['email', 'name'],
      passReqToCallback: true,
    });
  }

  async validate(
    req: Request,
    accessToken: string,
    refreshToken: string,
    profile: AppleProfile,
    done: (error: Error | null, user?: any, info?: any) => void,
  ): Promise<void> {
    const { id, name, email } = profile;

    if (!email) {
      return done(new Error('Email not provided by Apple'), false);
    }

    const displayName = name?.firstName
      ? `${name.firstName} ${name.lastName || ''}`.trim()
      : email;

    try {
      const ipAddress = req.ip || req.socket.remoteAddress || '0.0.0.0';
      const userAgent = req.headers['user-agent'];

      const result = await this.authService.validateOAuthUser(
        AuthProvider.APPLE,
        id,
        email,
        displayName,
        ipAddress,
        userAgent,
      );

      done(null, result);
    } catch (error) {
      done(error as Error, false);
    }
  }
}
