/*
  Warnings:

  - Made the column `description` on table `Conversation` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "Conversation" ALTER COLUMN "description" SET NOT NULL;
