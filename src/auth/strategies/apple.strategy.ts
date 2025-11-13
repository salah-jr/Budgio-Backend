import { Injectable } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { Strategy } from "passport-apple";
import { ConfigService } from "@nestjs/config";
import { AuthService } from "../auth.service";
import { AuthProvider } from "../../entities/user.entity";

interface AppleProfile {
	id: string;
	email: string;
	name?: {
		firstName?: string;
		lastName?: string;
	};
}

@Injectable()
export class AppleStrategy extends PassportStrategy(Strategy, "apple") {
	constructor(
		private configService: ConfigService,
		private authService: AuthService,
	) {
		super({
			clientID: configService.get<string>("APPLE_CLIENT_ID") || "",
			teamID: configService.get<string>("APPLE_TEAM_ID") || "",
			keyID: configService.get<string>("APPLE_KEY_ID") || "",
			privateKeyString: configService.get<string>("APPLE_PRIVATE_KEY") || "",
			callbackURL: configService.get<string>("APPLE_CALLBACK_URL") || "",
			scope: ["email", "name"],
		});
	}

	async validate(
		accessToken: string,
		refreshToken: string,
		profile: AppleProfile,
		done: (error: Error | null, user?: any, info?: any) => void,
	): Promise<void> {
		const { id, email, name } = profile;

		const firstName = name?.firstName || "";
		const lastName = name?.lastName || "";
		const displayName =
			`${firstName} ${lastName}`.trim() || email.split("@")[0];

		try {
			const result = await this.authService.validateOAuthUser(
				AuthProvider.APPLE,
				id,
				email,
				displayName,
			);

			done(null, result);
		} catch (error) {
			done(error as Error, false);
		}
	}
}
