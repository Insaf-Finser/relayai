-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "vector";

-- AlterTable
ALTER TABLE "KnowledgeChunk" ADD COLUMN     "embedding" vector(768);
