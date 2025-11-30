import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SavingsService } from './savings.service';
import { CreateSavingsGoalDto } from './dto/create-savings-goal.dto';
import { UpdateSavingsGoalDto } from './dto/update-savings-goal.dto';
import { CreateSavingsContributionDto } from './dto/create-savings-contribution.dto';
import { GetUser } from '../auth/get-user.decorator';
import { User } from '../entities/user.entity';

@ApiTags('Savings')
@ApiBearerAuth()
@Controller('savings')
export class SavingsController {
  constructor(private readonly savingsService: SavingsService) {}

  @Post('goals')
  @ApiOperation({ summary: 'Create a new savings goal' })
  @ApiResponse({
    status: 201,
    description: 'Savings goal created successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid input data',
  })
  @ApiResponse({
    status: 404,
    description: 'User not found',
  })
  createGoal(
    @Body() createSavingsGoalDto: CreateSavingsGoalDto,
    @GetUser() user: User,
  ) {
    return this.savingsService.createGoal(createSavingsGoalDto, user.id);
  }

  @Get('goals')
  @ApiOperation({ summary: 'Get all savings goals for the user' })
  @ApiResponse({
    status: 200,
    description: 'List of savings goals retrieved successfully',
    isArray: true,
  })
  findAllGoals(@GetUser() user: User) {
    return this.savingsService.findAllGoals(user.id);
  }

  @Get('goals/:id')
  @ApiOperation({ summary: 'Get a specific savings goal by ID' })
  @ApiResponse({
    status: 200,
    description: 'Savings goal retrieved successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Savings goal not found',
  })
  findOneGoal(@Param('id') id: string, @GetUser() user: User) {
    return this.savingsService.findOneGoal(id, user.id);
  }

  @Patch('goals/:id')
  @ApiOperation({ summary: 'Update a savings goal' })
  @ApiResponse({
    status: 200,
    description: 'Savings goal updated successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Savings goal not found',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid input data',
  })
  updateGoal(
    @Param('id') id: string,
    @Body() updateSavingsGoalDto: UpdateSavingsGoalDto,
    @GetUser() user: User,
  ) {
    return this.savingsService.updateGoal(id, updateSavingsGoalDto, user.id);
  }

  @Delete('goals/:id')
  @ApiOperation({ summary: 'Delete a savings goal (soft delete)' })
  @ApiResponse({
    status: 200,
    description: 'Savings goal deleted successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Savings goal not found',
  })
  removeGoal(@Param('id') id: string, @GetUser() user: User) {
    return this.savingsService.removeGoal(id, user.id);
  }

  @Post('goals/:id/contributions')
  @ApiOperation({ summary: 'Add a contribution to a savings goal' })
  @ApiResponse({
    status: 201,
    description: 'Contribution added successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid input data',
  })
  @ApiResponse({
    status: 404,
    description: 'Savings goal not found',
  })
  addContribution(
    @Param('id') id: string,
    @Body() createSavingsContributionDto: CreateSavingsContributionDto,
    @GetUser() user: User,
  ) {
    return this.savingsService.addContribution(
      id,
      createSavingsContributionDto,
      user.id,
    );
  }

  @Get('goals/:id/contributions')
  @ApiOperation({ summary: 'Get all contributions for a savings goal' })
  @ApiResponse({
    status: 200,
    description: 'List of contributions retrieved successfully',
    isArray: true,
  })
  @ApiResponse({
    status: 404,
    description: 'Savings goal not found',
  })
  findAllContributions(@Param('id') id: string, @GetUser() user: User) {
    return this.savingsService.findAllContributions(id, user.id);
  }
}
