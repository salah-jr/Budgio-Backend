import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { BudgetsService } from './budgets.service';
import { CreateMonthlyBudgetDto } from './dto/create-monthly-budget.dto';
import { UpdateMonthlyBudgetDto } from './dto/update-monthly-budget.dto';
import { GetUser } from '../auth/get-user.decorator';
import { User } from '../entities/user.entity';

@ApiTags('Budgets')
@ApiBearerAuth()
@Controller('budgets')
export class BudgetsController {
  constructor(private readonly budgetsService: BudgetsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new monthly budget' })
  @ApiResponse({
    status: 201,
    description: 'Monthly budget created successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid input data',
  })
  @ApiResponse({
    status: 404,
    description: 'User or category not found',
  })
  @ApiResponse({
    status: 409,
    description: 'Budget already exists for this category and month',
  })
  create(
    @Body() createMonthlyBudgetDto: CreateMonthlyBudgetDto,
    @GetUser() user: User,
  ) {
    return this.budgetsService.create(createMonthlyBudgetDto, user.id);
  }

  @Get()
  @ApiOperation({ summary: 'Get all budgets with optional month filter' })
  @ApiQuery({
    name: 'month',
    required: false,
    description: 'Filter by month (ISO date string)',
    example: '2024-01-01',
  })
  @ApiResponse({
    status: 200,
    description: 'List of budgets retrieved successfully',
    isArray: true,
  })
  findAll(@GetUser() user: User, @Query('month') month?: string) {
    return this.budgetsService.findAll(user.id, month);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a specific budget by ID' })
  @ApiResponse({
    status: 200,
    description: 'Budget retrieved successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Budget not found',
  })
  findOne(@Param('id') id: string, @GetUser() user: User) {
    return this.budgetsService.findOne(id, user.id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update an existing budget' })
  @ApiResponse({
    status: 200,
    description: 'Budget updated successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Budget not found',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid input data',
  })
  update(
    @Param('id') id: string,
    @Body() updateMonthlyBudgetDto: UpdateMonthlyBudgetDto,
    @GetUser() user: User,
  ) {
    return this.budgetsService.update(id, updateMonthlyBudgetDto, user.id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a budget' })
  @ApiResponse({
    status: 200,
    description: 'Budget deleted successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Budget not found',
  })
  remove(@Param('id') id: string, @GetUser() user: User) {
    return this.budgetsService.remove(id, user.id);
  }
}
