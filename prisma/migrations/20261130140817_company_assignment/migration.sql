-- AlterTable
ALTER TABLE "Company" ADD COLUMN     "assignedAt" TIMESTAMP(3),
ADD COLUMN     "assignedToId" TEXT;

-- CreateIndex
CREATE INDEX "Company_tenantId_assignedToId_idx" ON "Company"("tenantId", "assignedToId");

-- AddForeignKey
ALTER TABLE "Company" ADD CONSTRAINT "Company_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
