import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { GetUser } from 'src/auth/get-user.decorator';
import { User } from 'src/entities/user.entity';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UsersService } from './users.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { FileService } from 'src/storage/file.service';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly fileService: FileService,
  ) {}

  @Get('me')
  @ApiOperation({ summary: 'Get current user profile with subscription' })
  @ApiResponse({
    status: 200,
    description: 'User profile with subscription retrieved successfully',
  })
  async getProfile(
    @GetUser() user: User,
  ): Promise<User & { profileImage?: string; subscription: any }> {
    return this.usersService.getCurrentUser(user.id);
  }

  @Post('update')
  @ApiOperation({ summary: 'Update current user profile' })
  @ApiResponse({
    status: 200,
    description: 'User profile updated successfully',
  })
  @ApiResponse({ status: 400, description: 'Invalid update data' })
  @HttpCode(HttpStatus.OK)
  async updateProfile(
    @GetUser() user: User,
    @Body() updateData: UpdateUserDto,
  ): Promise<User> {
    const updatedUser = await this.usersService.update(user.id, updateData);

    return updatedUser;
  }

  @Post('profile-picture')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload profile picture' })
  @ApiResponse({
    status: 200,
    description: 'Profile picture uploaded successfully',
  })
  @ApiResponse({ status: 400, description: 'No file provided' })
  @HttpCode(HttpStatus.OK)
  async uploadProfilePicture(
    @GetUser() user: User,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('No file provided');
    }

    const result = await this.usersService.updateProfilePicture(user, file);

    return {
      message: 'Profile picture updated successfully',
      profileImage: result.url,
      user: {
        id: result.user.id,
        fullName: result.user.fullName,
        email: result.user.email,
      },
    };
  }

  @Post('delete-account')
  @ApiOperation({ summary: 'Delete current user account' })
  @ApiResponse({ status: 204, description: 'Account deleted successfully' })
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteAccount(@GetUser() user: User) {
    await this.usersService.delete(user.id);

    return HttpStatus.NO_CONTENT;
  }
}
