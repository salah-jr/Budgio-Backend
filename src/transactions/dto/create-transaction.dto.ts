import {
	IsString,
	IsNotEmpty,
	IsUUID,
	IsEnum,
	IsNumber,
	IsDateString,
	IsOptional,
	IsObject,
} from "class-validator";

enum TransactionType {
	EXPENSE = "expense",
	INCOME = "income",
}

enum TransactionSource {
	MANUAL = "manual",
	VOICE = "voice",
	RECEIPT = "receipt",
	SMS = "sms",
}

export class CreateTransactionDto {
	@IsUUID()
	@IsOptional()
	category_id?: string;

	@IsEnum(TransactionType)
	@IsNotEmpty()
	type: TransactionType;

	@IsString()
	@IsNotEmpty()
	title: string;

	@IsNumber()
	@IsNotEmpty()
	amount: number;

	@IsString()
	@IsNotEmpty()
	currency: string;

	@IsDateString()
	@IsNotEmpty()
	date: Date;

	@IsString()
	@IsOptional()
	description?: string;

	@IsEnum(TransactionSource)
	@IsNotEmpty()
	source: TransactionSource;

	@IsUUID()
	@IsOptional()
	receipt_id?: string;

	@IsUUID()
	@IsOptional()
	sms_suggestion_id?: string;

	@IsObject()
	@IsOptional()
	metadata?: any;
}
