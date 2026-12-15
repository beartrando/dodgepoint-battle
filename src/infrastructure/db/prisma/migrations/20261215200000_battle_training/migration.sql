-- TASK-59: тренировочные битвы (TASK-2) не показываются в истории и статистике игрока.
-- Признак приходит в matchmaking.matched; старые битвы — не тренировки.
ALTER TABLE "battles" ADD COLUMN "training" BOOLEAN NOT NULL DEFAULT false;
