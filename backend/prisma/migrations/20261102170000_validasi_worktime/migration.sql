-- Validasi HRD atas rekap worktime/lost time per periode cut-off (workflow bagian 10).
-- CreateTable
CREATE TABLE "worktime_validations" (
    "id" SERIAL NOT NULL,
    "periode" TEXT NOT NULL,
    "dari" DATE NOT NULL,
    "sampai" DATE NOT NULL,
    "totals" JSONB NOT NULL,
    "validated_by" INTEGER NOT NULL,
    "validated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "worktime_validations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "worktime_validations_periode_key" ON "worktime_validations"("periode");

-- AddForeignKey
ALTER TABLE "worktime_validations" ADD CONSTRAINT "worktime_validations_validated_by_fkey" FOREIGN KEY ("validated_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

