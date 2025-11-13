import { ConflictException, Injectable } from "@nestjs/common";
import type { EntityRepository } from "@mikro-orm/core";
import { InjectRepository } from "@mikro-orm/nestjs";
import { AuthProvider, User } from "../entities/user.entity";

@Injectable()
export class UsersService {
	constructor(
		@InjectRepository(User)
		private readonly userRepository: EntityRepository<User>,
	) {}

	async create(
		name: string,
		email: string,
		password?: string,
		provider: AuthProvider = AuthProvider.EMAIL,
		providerId?: string,
		profileImage?: string,
	): Promise<User> {
		const existingUser = await this.userRepository.findOne({ email });
		if (existingUser) {
			throw new ConflictException("Email already registered");
		}

		const user = new User(email, name, provider, providerId, password);

		if (profileImage) {
			user.profileImage = profileImage;
		}

		if (provider !== AuthProvider.EMAIL) {
			user.isEmailVerified = true;
		}

		await this.userRepository.getEntityManager().persistAndFlush(user);
		return user;
	}

	async findByEmail(email: string): Promise<User | null> {
		return this.userRepository.findOne({ email });
	}

	async findById(id: string): Promise<User | null> {
		return this.userRepository.findOne({ id });
	}

	async findByProviderAndProviderId(
		provider: AuthProvider,
		providerId: string,
	): Promise<User | null> {
		return this.userRepository.findOne({ provider, providerId });
	}
}
