import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-google-oauth20';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '../auth.service';
import { AuthProvider } from '../../entities/user.entity';

interface GoogleProfile {
  id: string;
  displayName: string;
  emails?: Array<{ value: string; verified: boolean }>;
  photos?: Array<{ value: string }>;
}

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(
    private configService: ConfigService,
    private authService: AuthService,
  ) {
    super({
      clientID: configService.get<string>('GOOGLE_CLIENT_ID') || '',
      clientSecret: configService.get<string>('GOOGLE_CLIENT_SECRET') || '',
      callbackURL: configService.get<string>('GOOGLE_CALLBACK_URL') || '',
      scope: ['email', 'profile'],
      passReqToCallback: true,
    });
  }

  async validate(
    req: any,
    accessToken: string,
    refreshToken: string,
    profile: GoogleProfile,
    done: (error: Error | null, user?: any, info?: any) => void,
  ): Promise<void> {
    const { id, displayName, emails, photos } = profile;

    const email = emails?.[0]?.value;
    const profileImage = photos?.[0]?.value;

    if (!email) {
      return done(new Error('Email not provided by Google'), false);
    }

    try {
      const ipAddress = req.ip || req.connection?.remoteAddress || '0.0.0.0';
      const userAgent = req.headers?.['user-agent'];

      const result = await this.authService.validateOAuthUser(
        AuthProvider.GOOGLE,
        id,
        email,
        displayName,
        ipAddress,
        userAgent,
        profileImage,
      );

      done(null, result);
    } catch (error) {
      done(error as Error, false);
    }
  }
}
