-- DropIndex
DROP INDEX "Company_tenantId_phone_idx";

-- AlterTable
ALTER TABLE "Company" ADD COLUMN     "phoneDigits" TEXT;

-- CreateIndex
CREATE INDEX "Company_tenantId_phoneDigits_idx" ON "Company"("tenantId", "phoneDigits");

UPDATE "Company" SET "phoneDigits" = NULLIF(regexp_replace("phone", '\D', '', 'g'), '') WHERE "phone" IS NOT NULL;
