-- Enable pgvector extension for email embeddings
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Dedicated database for MLflow (avoids Alembic revision conflicts with the app)
CREATE DATABASE sentraguard_mlflow OWNER sentraguard;
