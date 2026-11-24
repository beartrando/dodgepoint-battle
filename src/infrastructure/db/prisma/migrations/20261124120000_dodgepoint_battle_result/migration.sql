-- CreateEnum
CREATE TYPE "ParticipantState" AS ENUM ('Active', 'Eliminated', 'Left');

-- AlterTable
ALTER TABLE "battles" DROP COLUMN "board",
DROP COLUMN "last_move_at",
ADD COLUMN     "finished_at" TIMESTAMP(3);

-- DropEnum
DROP TYPE "BattleCellValue";

-- CreateTable
CREATE TABLE "battle_participants" (
    "battle_id" TEXT NOT NULL,
    "profile_id" TEXT NOT NULL,
    "state" "ParticipantState" NOT NULL,
    "lives" INTEGER NOT NULL,

    CONSTRAINT "battle_participants_pkey" PRIMARY KEY ("battle_id","profile_id")
);

-- AddForeignKey
ALTER TABLE "battle_participants" ADD CONSTRAINT "battle_participants_battle_id_fkey" FOREIGN KEY ("battle_id") REFERENCES "battles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

