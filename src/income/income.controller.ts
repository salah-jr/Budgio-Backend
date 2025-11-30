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
import { IncomeService } from './income.service';
import { CreateIncomeDto } from './dto/create-income.dto';
import { UpdateIncomeDto } from './dto/update-income.dto';
import { GetUser } from '../auth/get-user.decorator';
import { User } from '../entities/user.entity';

@ApiTags('Income')
@ApiBearerAuth()
@Controller('income')
export class IncomeController {
  constructor(private readonly incomeService: IncomeService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new income record' })
  @ApiResponse({
    status: 201,
    description: 'Income record created successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid input data',
  })
  @ApiResponse({
    status: 404,
    description: 'User not found',
  })
  create(@Body() createIncomeDto: CreateIncomeDto, @GetUser() user: User) {
    return this.incomeService.create(createIncomeDto, user.id);
  }

  @Get()
  @ApiOperation({ summary: 'Get all income records for the user' })
  @ApiResponse({
    status: 200,
    description: 'List of income records retrieved successfully',
    isArray: true,
  })
  findAll(@GetUser() user: User) {
    return this.incomeService.findAll(user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a specific income record by ID' })
  @ApiResponse({
    status: 200,
    description: 'Income record retrieved successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Income record not found',
  })
  findOne(@Param('id') id: string, @GetUser() user: User) {
    return this.incomeService.findOne(id, user.id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update an income record' })
  @ApiResponse({
    status: 200,
    description: 'Income record updated successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Income record not found',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid input data',
  })
  update(
    @Param('id') id: string,
    @Body() updateIncomeDto: UpdateIncomeDto,
    @GetUser() user: User,
  ) {
    return this.incomeService.update(id, updateIncomeDto, user.id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an income record' })
  @ApiResponse({
    status: 200,
    description: 'Income record deleted successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Income record not found',
  })
  remove(@Param('id') id: string, @GetUser() user: User) {
    return this.incomeService.remove(id, user.id);
  }
}
