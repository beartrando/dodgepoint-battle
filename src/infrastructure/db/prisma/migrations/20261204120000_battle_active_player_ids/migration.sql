-- Кто сейчас в битве (BattleProperties.active_player_ids, DODGEPOINT-10).
ALTER TABLE "battles" ADD COLUMN     "active_player_ids" TEXT[] DEFAULT ARRAY[]::TEXT[];
