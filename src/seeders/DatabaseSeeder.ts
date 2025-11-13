import { EntityManager } from "@mikro-orm/core";
import { Seeder } from "@mikro-orm/seeder";
import { faker } from "@faker-js/faker";
import {
	User,
	Category,
	Income,
	MonthlyBudget,
	Transaction,
	SavingsGoal,
	SavingsContribution,
	AuthProvider,
	TransactionType,
	TransactionSource,
	ContributionType,
} from "../entities";

export class DatabaseSeeder extends Seeder {
	async run(em: EntityManager): Promise<void> {
		const user = new User(
			faker.internet.email(),
			faker.person.fullName(),
			AuthProvider.EMAIL,
			undefined,
			"password",
		);
		await em.persistAndFlush(user);

		const categories = [
			new Category(user, "Food", "🍔", "#FFC300", 1),
			new Category(user, "Transport", "🚗", "#FF5733", 2),
			new Category(user, "Entertainment", "🎉", "#C70039", 3),
			new Category(user, "Shopping", "🛍️", "#900C3F", 4),
			new Category(user, "Health", "💊", "#581845", 5),
		];
		await em.persistAndFlush(categories);

		const income = new Income(user, "Salary", 5000, "EGP", new Date());
		await em.persistAndFlush(income);

		const monthlyBudgets = categories.map(
			(category) => new MonthlyBudget(user, category, new Date(), 1000),
		);
		await em.persistAndFlush(monthlyBudgets);

		const transactions = [
			new Transaction(
				user,
				TransactionType.EXPENSE,
				"Lunch",
				150,
				"EGP",
				new Date(),
				TransactionSource.MANUAL,
			),
			new Transaction(
				user,
				TransactionType.EXPENSE,
				"Gas",
				500,
				"EGP",
				new Date(),
				TransactionSource.MANUAL,
			),
			new Transaction(
				user,
				TransactionType.EXPENSE,
				"Movie",
				200,
				"EGP",
				new Date(),
				TransactionSource.MANUAL,
			),
		];
		transactions[0].category = categories[0];
		transactions[1].category = categories[1];
		transactions[2].category = categories[2];
		await em.persistAndFlush(transactions);

		const savingsGoal = new SavingsGoal(user, "Vacation", 10000);
		await em.persistAndFlush(savingsGoal);

		const savingsContribution = new SavingsContribution(
			user,
			savingsGoal,
			500,
			ContributionType.CONTRIBUTION,
			new Date(),
		);
		await em.persistAndFlush(savingsContribution);
	}
}
