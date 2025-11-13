import { Logger } from "@nestjs/common";
import { Options } from "@mikro-orm/core";
import { SqlHighlighter } from "@mikro-orm/sql-highlighter";
import { TsMorphMetadataProvider } from "@mikro-orm/reflection";
import { PostgreSqlDriver } from "@mikro-orm/postgresql";

const logger = new Logger("MikroORM");
const config = {
	entities: ["dist/**/*.entity.js"],
	entitiesTs: ["src/**/*.entity.ts"],
	dbName: process.env.DB_NAME || "budgio",
	driver: PostgreSqlDriver,
	ensureDatabase: false,
	port: process.env.DB_PORT || 5432,
	highlighter: new SqlHighlighter(),
	debug: true,
	logger: logger.log.bind(logger),
	host: process.env.DB_HOST || "localhost",
	user: process.env.DB_USERNAME || "postgres",
	password: process.env.DB_PASSWORD || "0005",
	metadataProvider: TsMorphMetadataProvider,
	migrations: {
		tableName: "mikro_orm_migrations", // name of database table with log of executed transactions
		path: "./migrations", // path to the folder with migrations
		pattern: /^[\w-]+\d+\.ts$/, // regex pattern for the migration files
		transactional: true, // wrap each migration in a transaction
		disableForeignKeys: true, // wrap statements with `set foreign_key_checks = 0` or equivalent
		allOrNothing: true, // wrap all migrations in master transaction
		dropTables: true, // allow to disable table dropping
		safe: true, // allow to disable table and column dropping
		emit: "ts", // migration generation mode
	},
	seeder: {
		path: "./src/seeders", // path to the folder with seeders
		pathTs: "./src/seeders", // path to the folder with seeders (if using ts-node)
		defaultSeeder: "DatabaseSeeder", // default seeder class name
		glob: "!(*.d).{js,ts}", // how to match seeder files (all .js and .ts files, but not .d.ts)
		emit: "ts", // seeder generation mode
	},
} as Options;

export default config;
