-- CreateEnum
CREATE TYPE "KnowledgeDocumentStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- AlterTable
ALTER TABLE "KnowledgeDocument" ADD COLUMN     "processingError" TEXT,
ADD COLUMN     "processingStatus" "KnowledgeDocumentStatus" NOT NULL DEFAULT 'COMPLETED';
