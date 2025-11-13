import { Module, DynamicModule } from "@nestjs/common";
import { AuthService } from "./auth.service";
import { UsersModule } from "../users/users.module";
import { JwtModule } from "@nestjs/jwt";
import { ConfigModule } from "@nestjs/config";
import { AuthController } from "./auth.controller";
import { jwtConstants } from "./constants";
import { AuthGuard } from "./auth.guard";
import { GoogleStrategy } from "./strategies/google.strategy";
import { AppleStrategy } from "./strategies/apple.strategy";

@Module({})
export class AuthModule {
	static forRoot(): DynamicModule {
		return {
			module: AuthModule,
			imports: [
				UsersModule,
				ConfigModule,
				JwtModule.register({
					global: true,
					secret: jwtConstants.secret,
					signOptions: { expiresIn: "7d" },
				}),
			],
			providers: [
				AuthService,
				{
					provide: "APP_GUARD",
					useClass: AuthGuard,
				},
			],
			controllers: [AuthController],
			exports: [AuthService],
		};
	}

	static forRootWithOAuth(): DynamicModule {
		const providers: any[] = [
			AuthService,
			{
				provide: "APP_GUARD",
				useClass: AuthGuard,
			},
		];

		// Conditionally add Google Strategy
		if (
			process.env.GOOGLE_CLIENT_ID &&
			process.env.GOOGLE_CLIENT_SECRET &&
			process.env.GOOGLE_CALLBACK_URL
		) {
			providers.push(GoogleStrategy);
		}

		// Conditionally add Apple Strategy
		if (
			process.env.APPLE_CLIENT_ID &&
			process.env.APPLE_TEAM_ID &&
			process.env.APPLE_KEY_ID &&
			process.env.APPLE_PRIVATE_KEY &&
			process.env.APPLE_CALLBACK_URL
		) {
			providers.push(AppleStrategy);
		}

		return {
			module: AuthModule,
			imports: [
				UsersModule,
				ConfigModule,
				JwtModule.register({
					global: true,
					secret: jwtConstants.secret,
					signOptions: { expiresIn: "7d" },
				}),
			],
			providers,
			controllers: [AuthController],
			exports: [AuthService],
		};
	}
}
