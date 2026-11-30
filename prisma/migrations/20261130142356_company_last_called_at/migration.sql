-- AlterTable
ALTER TABLE "Company" ADD COLUMN     "lastCalledAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Company_tenantId_lastCalledAt_idx" ON "Company"("tenantId", "lastCalledAt");

UPDATE "Company" c SET "lastCalledAt" = m.last FROM (SELECT "companyId", MAX("calledAt") AS last FROM "Call" GROUP BY "companyId") m WHERE m."companyId" = c."id";
