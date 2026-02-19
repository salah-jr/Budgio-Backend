import {
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import type { EntityRepository } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import { AuthProvider, User } from '../entities/user.entity';
import { UpdateUserDto } from './dto/update-user.dto';
import { FileService } from '../storage/file.service';
import { FileCategory } from '../entities/file-metadata.entity';
import { CategoriesService } from '../categories/categories.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import * as bcrypt from 'bcrypt';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepository: EntityRepository<User>,
    private readonly fileService: FileService,
    private readonly categoriesService: CategoriesService,
    private readonly subscriptionsService: SubscriptionsService,
  ) {}

  async create(
    name: string,
    email: string,
    password?: string,
    provider: AuthProvider = AuthProvider.EMAIL,
    providerId?: string,
  ): Promise<User> {
    const existingUser = await this.userRepository.findOne({ email });
    if (existingUser) {
      throw new ConflictException('Email already registered');
    }

    const user = new User(email, name, provider, providerId, password);

    if (provider !== AuthProvider.EMAIL) {
      user.isEmailVerified = true;
    }

    await this.userRepository.getEntityManager().persistAndFlush(user);

    // Seed predefined categories for new user
    await this.categoriesService.seedPredefinedCategories(user);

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

    if (updateData.defaultCurrency) {
      user.defaultCurrency = updateData.defaultCurrency;
    }

    if (updateData.language) {
      user.language = updateData.language;
    }

    if (updateData.onboardingCompleted !== undefined) {
      user.onboardingCompleted = updateData.onboardingCompleted;
    }

    if (updateData.enableDailyReminder !== undefined) {
      user.enableDailyReminder = updateData.enableDailyReminder;
    }

    await this.userRepository.getEntityManager().persistAndFlush(user);
    return user;
  }

  async delete(userId: string): Promise<User> {
    const user: User = await this.userRepository.findOneOrFail({ id: userId });

    // Clean up all user files from MinIO before deleting the user record
    await this.deleteAllUserFiles(user);

    await this.userRepository.getEntityManager().removeAndFlush(user);
    return user;
  }

  async deleteAccountByCredentials(
    email: string,
    password: string,
  ): Promise<void> {
    const user = await this.userRepository.findOne({ email });

    if (!user || !user.password) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    await this.deleteAllUserFiles(user);
    await this.userRepository.getEntityManager().removeAndFlush(user);
  }

  private async deleteAllUserFiles(user: User): Promise<void> {
    try {
      const userFiles = await this.fileService.getUserFiles(user);

      for (const file of userFiles) {
        try {
          await this.fileService.deleteUserFile(user, file.id);
        } catch (error) {
          this.logger.warn(
            `Failed to delete file ${file.id} for user ${user.id}: ${error}`,
          );
        }
      }

      this.logger.log(
        `Cleaned up ${userFiles.length} files for user ${user.id}`,
      );
    } catch (error) {
      this.logger.warn(
        `Failed to clean up files for user ${user.id}: ${error}`,
      );
    }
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

    user.profileImageFileId = fileMetadata.id;
    await this.userRepository.getEntityManager().persistAndFlush(user);

    return { user, url };
  }

  async getCurrentUser(
    userId: string,
  ): Promise<User & { profileImage?: string; subscription: any }> {
    const user = await this.userRepository.findOneOrFail({ id: userId });

    let profileImage: string | undefined;
    if (user.profileImageFileId) {
      try {
        profileImage = await this.fileService.getFileUrl(
          user,
          user.profileImageFileId,
          3600,
        );
      } catch {
        this.logger.warn(`Failed to get profile image URL for user ${userId}`);
      }
    }

    const subscription =
      await this.subscriptionsService.getCurrentSubscription(userId);

    return {
      ...user,
      profileImage,
      subscription,
    };
  }
}
