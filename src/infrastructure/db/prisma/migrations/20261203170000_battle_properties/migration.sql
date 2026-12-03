-- Свойства битвы (BattleProperties): карта и боты; победителя на бесконечной арене нет.
ALTER TABLE "battles" DROP COLUMN "winner_id",
ADD COLUMN     "bot_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "map_width" DOUBLE PRECISION,
ADD COLUMN     "map_height" DOUBLE PRECISION;

-- Поиск идущей битвы, в которой игрок активен (initBattle).
CREATE INDEX "battle_participants_profile_id_state_idx" ON "battle_participants"("profile_id", "state");
