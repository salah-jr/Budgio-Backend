# Database Migrations

Quick reference for MikroORM migration commands:

## Common Commands

```bash
# Create new migration with current schema diff
npx mikro-orm migration:create

# Migrate up to the latest version
npx mikro-orm migration:up

# Migrate one step down
npx mikro-orm migration:down

# List all executed migrations
npx mikro-orm migration:list

# Check if schema is up to date
npx mikro-orm migration:check

# List all pending migrations
npx mikro-orm migration:pending
```

## Fresh Database

```bash
# Drop the database and migrate up to the latest version
npx mikro-orm migration:fresh

# Fresh migration with default seeder
npx mikro-orm migration:fresh --seed

# Fresh migration with specific seeder
npx mikro-orm migration:fresh --seed=UsersSeeder
```
