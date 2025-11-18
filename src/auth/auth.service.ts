import { Injectable, UnauthorizedException } from "@nestjs/common";
import { UsersService } from "../users/users.service";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcrypt";
import { AuthProvider, User } from "../entities/user.entity";
import { RegisterDto } from "./dto/register.dto";
import { LoginDto } from "./dto/login.dto";

@Injectable()
export class AuthService {
	constructor(
		private usersService: UsersService,
		private jwtService: JwtService,
	) {}

	async register(
		registerDto: RegisterDto,
	): Promise<{ access_token: string; user: Partial<User> }> {
		const hashedPassword = await bcrypt.hash(registerDto.password, 10);

		const user = await this.usersService.create(
			registerDto.name,
			registerDto.email,
			hashedPassword,
		);

		const payload = { sub: user.id, email: user.email };
		const access_token = await this.jwtService.signAsync(payload);

		return {
			access_token,
			user: {
				id: user.id,
				fullName: user.fullName,
				email: user.email,
				profileImage: user.profileImage,
			},
		};
	}

	async login(
		loginDto: LoginDto,
	): Promise<{ access_token: string; user: Partial<User> }> {
		const user = await this.usersService.findByEmail(loginDto.email);

		if (!user || !user.password) {
			throw new UnauthorizedException("Invalid credentials");
		}

		const isPasswordValid = await bcrypt.compare(
			loginDto.password,
			user.password,
		);

		if (!isPasswordValid) {
			throw new UnauthorizedException("Invalid credentials");
		}

		const payload = { sub: user.id, email: user.email };
		const access_token = await this.jwtService.signAsync(payload);

		return {
			access_token,
			user: {
				id: user.id,
				fullName: user.fullName,
				email: user.email,
				profileImage: user.profileImage,
			},
		};
	}

	async getUserByEmail(email: string): Promise<Partial<User>> {
		const user = await this.usersService.findByEmail(email);

		if (!user) {
			throw new UnauthorizedException("User not found");
		}

		return {
			id: user.id,
			fullName: user.fullName,
			email: user.email,
			profileImage: user.profileImage,
		};
	}

	async validateOAuthUser(
		provider: AuthProvider,
		providerId: string,
		email: string,
		name: string,
		profileImage?: string,
	): Promise<{ access_token: string; user: Partial<User> }> {
		let user = await this.usersService.findByProviderAndProviderId(
			provider,
			providerId,
		);

		if (!user) {
			user = await this.usersService.findByEmail(email);

			if (user) {
				throw new UnauthorizedException(
					"Email already registered with a different authentication method",
				);
			}

			user = await this.usersService.create(
				name,
				email,
				undefined,
				provider,
				providerId,
				profileImage,
			);
		}

		const payload = { sub: user.id, email: user.email };
		const access_token = await this.jwtService.signAsync(payload);

		return {
			access_token,
			user: {
				id: user.id,
				fullName: user.fullName,
				email: user.email,
				profileImage: user.profileImage,
			},
		};
	}
}
