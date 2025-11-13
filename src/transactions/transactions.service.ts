import { Injectable, NotFoundException } from "@nestjs/common";
import { EntityManager } from "@mikro-orm/core";
import { InjectRepository } from "@mikro-orm/nestjs";
import { EntityRepository } from "@mikro-orm/postgresql";
import { Transaction } from "../entities/transaction.entity";
import { CreateTransactionDto } from "./dto/create-transaction.dto";
import { UpdateTransactionDto } from "./dto/update-transaction.dto";
import { User } from "../entities/user.entity";
import { Category } from "../entities/category.entity";
import { Receipt } from "../entities/receipt.entity";
import { SmsSuggestion } from "../entities/sms-suggestion.entity";

@Injectable()
export class TransactionsService {
	constructor(
		private readonly em: EntityManager,
		@InjectRepository(Transaction)
		private readonly transactionRepository: EntityRepository<Transaction>,
	) {}

	async create(
		createTransactionDto: CreateTransactionDto,
		userId: string,
	): Promise<Transaction> {
		const user = await this.em.findOne(User, { id: userId });
		if (!user) {
			throw new NotFoundException("User not found");
		}

		// Extract IDs from DTO
		const {
			category_id,
			receipt_id,
			sms_suggestion_id,
			type,
			title,
			amount,
			currency,
			date,
			source,
			description,
			metadata,
		} = createTransactionDto;

		// Create transaction using constructor
		const transaction = new Transaction(
			user,
			type,
			title,
			amount,
			currency,
			date,
			source,
		);

		// Set optional fields
		if (description) {
			transaction.description = description;
		}
		if (metadata) {
			transaction.metadata = metadata;
		}

		// Load and set related entities if IDs are provided
		if (category_id) {
			const category = await this.em.findOne(Category, { id: category_id });
			if (category) transaction.category = category;
		}
		if (receipt_id) {
			const receipt = await this.em.findOne(Receipt, { id: receipt_id });
			if (receipt) transaction.receipt = receipt;
		}
		if (sms_suggestion_id) {
			const smsSuggestion = await this.em.findOne(SmsSuggestion, {
				id: sms_suggestion_id,
			});
			if (smsSuggestion) transaction.smsSuggestion = smsSuggestion;
		}

		await this.em.persistAndFlush(transaction);
		return transaction;
	}

	async findAll(userId: string): Promise<Transaction[]> {
		return this.transactionRepository.find({ user: { id: userId } });
	}

	async findOne(id: string, userId: string): Promise<Transaction> {
		const transaction = await this.transactionRepository.findOne({
			id,
			user: { id: userId },
		});
		if (!transaction) {
			throw new NotFoundException("Transaction not found");
		}
		return transaction;
	}

	async update(
		id: string,
		updateTransactionDto: UpdateTransactionDto,
		userId: string,
	): Promise<Transaction> {
		const transaction = await this.findOne(id, userId);
		this.transactionRepository.assign(transaction, updateTransactionDto);
		await this.em.flush();
		return transaction;
	}

	async remove(id: string, userId: string): Promise<void> {
		const transaction = await this.findOne(id, userId);
		await this.em.removeAndFlush(transaction);
	}
}
