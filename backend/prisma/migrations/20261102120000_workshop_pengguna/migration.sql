-- Workshop tempat PIC Divisi bekerja, untuk mengisi otomatis form kebutuhan PKL.
ALTER TABLE "users" ADD COLUMN "workshop_id" INTEGER;
ALTER TABLE "users" ADD CONSTRAINT "users_workshop_id_fkey" FOREIGN KEY ("workshop_id") REFERENCES "workshops"("id") ON DELETE SET NULL ON UPDATE CASCADE;
