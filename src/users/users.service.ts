import { ConflictException, Injectable, Logger } from '@nestjs/common';
import type { EntityRepository } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { AuthProvider, User } from '../entities/user.entity';
import { UpdateUserDto } from './dto/update-user.dto';
import { FileService } from '../storage/file.service';
import { FileCategory } from '../entities/file-metadata.entity';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepository: EntityRepository<User>,
    private readonly fileService: FileService,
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
      throw new ConflictException('Email already registered');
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

  async update(userId: string, updateData: UpdateUserDto): Promise<User> {
    const user: User = await this.userRepository.findOneOrFail({ id: userId });

    if (updateData.fullName) {
      user.fullName = updateData.fullName;
    }

    if (updateData.email) {
      user.email = updateData.email;
    }

    if (updateData.profileImage) {
      user.profileImage = updateData.profileImage;
    }

    if (updateData.defaultCurrency) {
      user.defaultCurrency = updateData.defaultCurrency;
    }

    if (updateData.language) {
      user.language = updateData.language;
    }

    if (updateData.onboardingCompleted !== undefined) {
      user.onboardingCompleted = updateData.onboardingCompleted;
    }

    await this.userRepository.getEntityManager().persistAndFlush(user);
    return user;
  }

  async delete(userId: string): Promise<User> {
    const user: User = await this.userRepository.findOneOrFail({ id: userId });
    await this.userRepository.getEntityManager().removeAndFlush(user);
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

  async updateProfilePicture(
    user: User,
    file: Express.Multer.File,
  ): Promise<{ user: User; url: string }> {
    if (user.profileImageFileId) {
      try {
        await this.fileService.deleteUserFile(user, user.profileImageFileId);
      } catch {
        this.logger.warn(
          `Failed to delete old profile picture for user ${user.id}`,
        );
      }
    }

    const fileMetadata = await this.fileService.uploadUserFile(
      user,
      file,
      FileCategory.PROFILE,
    );

    const url = await this.fileService.getFileUrl(user, fileMetadata.id);

    user.profileImage = url;
    user.profileImageFileId = fileMetadata.id;
    await this.userRepository.getEntityManager().persistAndFlush(user);

    return { user, url };
  }
}
