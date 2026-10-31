-- CreateEnum
CREATE TYPE "dbis_status" AS ENUM ('belum', 'aktif');

-- CreateEnum
CREATE TYPE "attendance" AS ENUM ('diundang', 'hadir', 'tidak_hadir');

-- CreateTable
CREATE TABLE "orientation_sessions" (
    "id" SERIAL NOT NULL,
    "tanggal" DATE NOT NULL,
    "waktu" TEXT NOT NULL,
    "lokasi" TEXT NOT NULL,
    "kontak_hrd" TEXT NOT NULL,
    "catatan" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "created_by" INTEGER,

    CONSTRAINT "orientation_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orientation_attendees" (
    "id" SERIAL NOT NULL,
    "session_id" INTEGER NOT NULL,
    "participant_id" INTEGER NOT NULL,
    "kehadiran" "attendance" NOT NULL DEFAULT 'diundang',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "orientation_attendees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dbis_sync_logs" (
    "id" SERIAL NOT NULL,
    "direction" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entity_id" INTEGER,
    "status" TEXT NOT NULL,
    "request" JSONB,
    "response" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dbis_sync_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "orientation_sessions_tanggal_idx" ON "orientation_sessions"("tanggal");

-- CreateIndex
CREATE INDEX "orientation_attendees_participant_id_idx" ON "orientation_attendees"("participant_id");

-- CreateIndex
CREATE UNIQUE INDEX "orientation_attendees_session_id_participant_id_key" ON "orientation_attendees"("session_id", "participant_id");

-- CreateIndex
CREATE INDEX "dbis_sync_logs_entity_entity_id_idx" ON "dbis_sync_logs"("entity", "entity_id");

-- CreateIndex
CREATE INDEX "dbis_sync_logs_created_at_idx" ON "dbis_sync_logs"("created_at");

-- AddForeignKey
ALTER TABLE "orientation_attendees" ADD CONSTRAINT "orientation_attendees_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "orientation_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orientation_attendees" ADD CONSTRAINT "orientation_attendees_participant_id_fkey" FOREIGN KEY ("participant_id") REFERENCES "participants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
