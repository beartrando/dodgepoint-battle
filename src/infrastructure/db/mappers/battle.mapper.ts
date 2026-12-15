import {Battle, BattleParticipant, ParticipantState} from "@prisma/client";

import BattleEntity from "../../../domain/battle/battle.entity";
import BattlePlayerIds from "../../../domain/battle/value-objects/battle-player-ids.vo";
import BattleParticipantResult from "../../../domain/battle/value-objects/battle-participant-result.vo";
import BattleStatusMapper from "./battle/status.mapper";
import ParticipantStateMapper from "./battle/participant-state.mapper";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import BattleRatingRow from "../../../domain/battle/value-objects/battle-rating-row.vo";

export type BattleWithParticipants = Battle & { participants: BattleParticipant[] };

// training и game не пишутся из свойств: их задаёт только matchmaking.matched (createIfMissing).
type BattleSaveData = Omit<Battle, "updatedAt" | "training" | "game">;

/** Состояние участника из снимка; счётчики и признак бота пишутся отдельно. */
type BattleParticipantSaveData = Pick<BattleParticipant, "profileId" | "state" | "lives">;

/** Счётчики участника из рейтинга свойств битвы (TASK-58). */
export type ParticipantCountersSaveData = Pick<BattleParticipant, "profileId" | "hitsDealt" | "hitsTaken" | "eliminations">;

export class BattleDbMapper {

    static toPersistence(battle: BattleEntity): BattleSaveData {
        return {
            id: battle.id.value,
            playerIds: battle.playerIds.value.map((id: ProfileId) => id.value),
            botIds: battle.botIds.map(id => id.value),
            activePlayerIds: battle.activePlayerIds.map(id => id.value),
            status: BattleStatusMapper.toPersistence(battle.status),
            mapWidth: battle.map?.width ?? null,
            mapHeight: battle.map?.height ?? null,
            createdAt: battle.createdAt,
            finishedAt: battle.finishedAt,
        };
    }

    static participantsToPersistence(participants: BattleParticipantResult[]): BattleParticipantSaveData[] {
        return participants.map(participant => ({
            profileId: participant.profileId.value,
            state: ParticipantStateMapper.toPersistence(participant.state),
            lives: participant.lives,
        }));
    }

    static countersToPersistence(battle: BattleEntity): ParticipantCountersSaveData[] {
        return battle.rating.map(row => ({
            profileId: row.profileId.value,
            hitsDealt: row.hitsDealt,
            hitsTaken: row.hitsTaken,
            eliminations: row.eliminations,
        }));
    }

    /**
     * Рейтинг битвы (API не меняется, TASK-58): строки участников в бою — как
     * присылал engine (вышел или выбыл — строки нет; после завершения — кто был в бою).
     */
    static toDomain(battle: BattleWithParticipants): BattleEntity {
        return BattleEntity.create({
            id: new BattleId(battle.id),
            playerIds: new BattlePlayerIds(battle.playerIds.map((id: string) => new ProfileId(id))),
            botIds: battle.botIds.map(id => new ProfileId(id)),
            activePlayerIds: battle.activePlayerIds.map(id => new ProfileId(id)),
            rating: battle.participants
                .filter(participant => participant.state === ParticipantState.Active)
                .map(participant => BattleRatingRow.create({
                    profileId: new ProfileId(participant.profileId),
                    hitsDealt: participant.hitsDealt,
                    hitsTaken: participant.hitsTaken,
                    eliminations: participant.eliminations,
                })),
            status: BattleStatusMapper.toDomain(battle.status),
            map: battle.mapWidth !== null && battle.mapHeight !== null
                ? {width: battle.mapWidth, height: battle.mapHeight}
                : null,
            participants: battle.participants.map(participant => BattleParticipantResult.create({
                profileId: new ProfileId(participant.profileId),
                state: ParticipantStateMapper.toDomain(participant.state),
                lives: participant.lives,
            })),
            createdAt: battle.createdAt,
            updatedAt: battle.updatedAt,
            finishedAt: battle.finishedAt,
        });
    }
}

export default BattleDbMapper;
