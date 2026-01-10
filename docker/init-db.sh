#!/bin/bash
set -e

# This script runs after PostgreSQL starts
# It ensures the password is correctly set for scram-sha-256 authentication

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
    ALTER USER $POSTGRES_USER PASSWORD '$POSTGRES_PASSWORD';
EOSQL

echo "Database password verified/updated for scram-sha-256 authentication"
