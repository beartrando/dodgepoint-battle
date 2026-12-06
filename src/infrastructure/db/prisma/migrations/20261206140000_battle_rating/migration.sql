-- Рейтинг битвы (BattleProperties.rating, DODGEPOINT-19): строки участников, которые
-- сейчас в бою — profileId, hitsDealt, hitsTaken, eliminations. Перезаписывается
-- свойствами engine; после завершения — последний рейтинг.
ALTER TABLE "battles" ADD COLUMN     "rating" JSONB NOT NULL DEFAULT '[]';
