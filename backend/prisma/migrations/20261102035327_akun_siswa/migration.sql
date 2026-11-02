-- AlterEnum
ALTER TYPE "role" ADD VALUE 'siswa';

-- AlterTable
ALTER TABLE "application_students" ADD COLUMN     "user_id" INTEGER;

-- CreateIndex
CREATE INDEX "application_students_user_id_idx" ON "application_students"("user_id");

-- AddForeignKey
ALTER TABLE "application_students" ADD CONSTRAINT "application_students_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
