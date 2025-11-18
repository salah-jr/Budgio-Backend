import { Module } from "@nestjs/common";
import { AuthService } from "./auth.service";
import { UsersModule } from "../users/users.module";
import { JwtModule } from "@nestjs/jwt";
import { ConfigModule } from "@nestjs/config";
import { AuthController } from "./auth.controller";
import { jwtConstants } from "./constants";
import { AuthGuard } from "./auth.guard";
import { GoogleStrategy } from "./strategies/google.strategy";

@Module({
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
		GoogleStrategy,
		{
			provide: "APP_GUARD",
			useClass: AuthGuard,
		},
	],
	controllers: [AuthController],
	exports: [AuthService],
})
export class AuthModule {}
