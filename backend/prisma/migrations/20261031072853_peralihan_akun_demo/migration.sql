-- AlterTable
ALTER TABLE "refresh_tokens" ADD COLUMN     "actor_id" INTEGER;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "can_switch_role" BOOLEAN NOT NULL DEFAULT false;
