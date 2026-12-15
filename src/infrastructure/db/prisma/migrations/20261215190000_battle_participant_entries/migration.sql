-- TASK-58: история участников — входы с причиной выхода, счётчики и признак бота
-- в battle_participants (вместо battles.rating).

CREATE TYPE "ParticipantExitReason" AS ENUM ('Eliminated', 'Left', 'Disconnected', 'Idle', 'NotStarted', 'BattleFinished');

ALTER TABLE "battle_participants"
    ADD COLUMN "is_bot"       BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "hits_dealt"   INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "hits_taken"   INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "eliminations" INTEGER NOT NULL DEFAULT 0;

-- Строки рейтинга без записи участника — участник в бою.
INSERT INTO "battle_participants" ("battle_id", "profile_id", "state", "lives")
SELECT b."id", r->>'profileId', 'Active', 0
FROM "battles" b, jsonb_array_elements(b."rating") r
WHERE r->>'profileId' IS NOT NULL
ON CONFLICT DO NOTHING;

UPDATE "battle_participants" p
SET "hits_dealt"   = COALESCE((r->>'hitsDealt')::int, 0),
    "hits_taken"   = COALESCE((r->>'hitsTaken')::int, 0),
    "eliminations" = COALESCE((r->>'eliminations')::int, 0)
FROM "battles" b, jsonb_array_elements(b."rating") r
WHERE p."battle_id" = b."id" AND r->>'profileId' = p."profile_id";

UPDATE "battle_participants" p
SET "is_bot" = true
FROM "battles" b
WHERE p."battle_id" = b."id" AND p."profile_id" = ANY (b."bot_ids");

ALTER TABLE "battles" DROP COLUMN "rating";

CREATE TABLE "battle_participant_entries" (
    "id"          TEXT NOT NULL,
    "battle_id"   TEXT NOT NULL,
    "profile_id"  TEXT NOT NULL,
    "is_bot"      BOOLEAN NOT NULL DEFAULT false,
    "joined_at"   TIMESTAMP(3) NOT NULL,
    "left_at"     TIMESTAMP(3),
    "exit_reason" "ParticipantExitReason",

    CONSTRAINT "battle_participant_entries_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "battle_participant_entries_battle_id_profile_id_idx" ON "battle_participant_entries"("battle_id", "profile_id");
CREATE INDEX "battle_participant_entries_profile_id_joined_at_idx" ON "battle_participant_entries"("profile_id", "joined_at");

ALTER TABLE "battle_participant_entries"
    ADD CONSTRAINT "battle_participant_entries_battle_id_fkey"
    FOREIGN KEY ("battle_id") REFERENCES "battles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
