-- Jalur mahasiswa melamar sendiri (keputusan klien 2026-11-11): peran mahasiswa, sasaran kuota, profil mahasiswa,
-- dan detail lamaran (CV, KTM, transkrip, jenis magang, periode yang diinginkan). Kuota lama terbuka untuk semua.

-- CreateEnum
CREATE TYPE "request_audience" AS ENUM ('sekolah', 'mahasiswa', 'semua');

-- CreateEnum
CREATE TYPE "student_level" AS ENUM ('d3', 'd4', 's1', 's2');

-- CreateEnum
CREATE TYPE "internship_type" AS ENUM ('wajib_kurikulum', 'mbkm', 'mandiri');

-- AlterEnum
ALTER TYPE "role" ADD VALUE 'mahasiswa';

-- AlterTable
ALTER TABLE "placement_requests" ADD COLUMN     "sasaran" "request_audience" NOT NULL DEFAULT 'semua';

-- CreateTable
CREATE TABLE "student_profiles" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "nim" TEXT NOT NULL,
    "school_id" INTEGER NOT NULL,
    "major_id" INTEGER NOT NULL,
    "jenjang" "student_level" NOT NULL,
    "semester" INTEGER NOT NULL,
    "ipk" DECIMAL(3,2),
    "phone" TEXT NOT NULL,
    "cv_file_id" INTEGER,
    "ktm_file_id" INTEGER,
    "transkrip_file_id" INTEGER,
    "portofolio_url" TEXT,
    "aktif_dinyatakan_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "student_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_application_details" (
    "application_student_id" INTEGER NOT NULL,
    "jenjang" "student_level" NOT NULL,
    "semester" INTEGER NOT NULL,
    "ipk" DECIMAL(3,2),
    "cv_file_id" INTEGER NOT NULL,
    "ktm_file_id" INTEGER NOT NULL,
    "transkrip_file_id" INTEGER,
    "portofolio_url" TEXT,
    "jenis_magang" "internship_type" NOT NULL,
    "periode_mulai" DATE NOT NULL,
    "periode_selesai" DATE NOT NULL,
    "motivasi" TEXT,

    CONSTRAINT "student_application_details_pkey" PRIMARY KEY ("application_student_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "student_profiles_user_id_key" ON "student_profiles"("user_id");

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_major_id_fkey" FOREIGN KEY ("major_id") REFERENCES "majors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_cv_file_id_fkey" FOREIGN KEY ("cv_file_id") REFERENCES "files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_ktm_file_id_fkey" FOREIGN KEY ("ktm_file_id") REFERENCES "files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_transkrip_file_id_fkey" FOREIGN KEY ("transkrip_file_id") REFERENCES "files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_application_details" ADD CONSTRAINT "student_application_details_application_student_id_fkey" FOREIGN KEY ("application_student_id") REFERENCES "application_students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_application_details" ADD CONSTRAINT "student_application_details_cv_file_id_fkey" FOREIGN KEY ("cv_file_id") REFERENCES "files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_application_details" ADD CONSTRAINT "student_application_details_ktm_file_id_fkey" FOREIGN KEY ("ktm_file_id") REFERENCES "files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_application_details" ADD CONSTRAINT "student_application_details_transkrip_file_id_fkey" FOREIGN KEY ("transkrip_file_id") REFERENCES "files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

