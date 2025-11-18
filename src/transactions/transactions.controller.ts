import {
	Controller,
	Get,
	Post,
	Body,
	Patch,
	Param,
	Delete,
	UseGuards,
} from "@nestjs/common";
import { TransactionsService } from "./transactions.service";
import { CreateTransactionDto } from "./dto/create-transaction.dto";
import { UpdateTransactionDto } from "./dto/update-transaction.dto";
import { AuthGuard } from "../auth/auth.guard";
import { GetUser } from "../auth/get-user.decorator";
import { User } from "../entities/user.entity";
import { ApiBearerAuth } from "@nestjs/swagger";

@UseGuards(AuthGuard)
@Controller("transactions")
export class TransactionsController {
	constructor(private readonly transactionsService: TransactionsService) {}

	@Post()
	@ApiBearerAuth()
	create(
		@Body() createTransactionDto: CreateTransactionDto,
		@GetUser() user: User,
	) {
		return this.transactionsService.create(createTransactionDto, user.id);
	}

	@Get()
	@ApiBearerAuth()
	findAll(@GetUser() user: User) {
		return this.transactionsService.findAll(user.id);
	}

	@Get(":id")
	@ApiBearerAuth()
	findOne(@Param("id") id: string, @GetUser() user: User) {
		return this.transactionsService.findOne(id, user.id);
	}

	@Patch(":id")
	@ApiBearerAuth()
	update(
		@Param("id") id: string,
		@Body() updateTransactionDto: UpdateTransactionDto,
		@GetUser() user: User,
	) {
		return this.transactionsService.update(id, updateTransactionDto, user.id);
	}

	@Delete(":id")
	@ApiBearerAuth()
	remove(@Param("id") id: string, @GetUser() user: User) {
		return this.transactionsService.remove(id, user.id);
	}
}
