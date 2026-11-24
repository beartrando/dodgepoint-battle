import {Battle, BattleParticipant} from "@prisma/client";

import BattleEntity from "../../../domain/battle/battle.entity";
import BattlePlayerIds from "../../../domain/battle/value-objects/battle-player-ids.vo";
import BattleParticipantResult from "../../../domain/battle/value-objects/battle-participant-result.vo";
import BattleStatusMapper from "./battle/status.mapper";
import ParticipantStateMapper from "./battle/participant-state.mapper";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";

export type BattleWithParticipants = Battle & { participants: BattleParticipant[] };

type BattleSaveData = Omit<Battle, "updatedAt">;

type BattleParticipantSaveData = Omit<BattleParticipant, "battleId">;

export class BattleDbMapper {

    static toPersistence(battle: BattleEntity): BattleSaveData {
        return {
            id: battle.id.value,
            playerIds: battle.playerIds.value.map((id: ProfileId) => id.value),
            status: BattleStatusMapper.toPersistence(battle.status),
            winnerId: battle.winnerId?.value ?? null,
            createdAt: battle.createdAt,
            finishedAt: battle.finishedAt,
        };
    }

    static participantsToPersistence(battle: BattleEntity): BattleParticipantSaveData[] {
        return battle.participants.map(participant => ({
            profileId: participant.profileId.value,
            state: ParticipantStateMapper.toPersistence(participant.state),
            lives: participant.lives,
        }));
    }

    static toDomain(battle: BattleWithParticipants): BattleEntity {
        return BattleEntity.create({
            id: new BattleId(battle.id),
            playerIds: new BattlePlayerIds(battle.playerIds.map((id: string) => new ProfileId(id))),
            status: BattleStatusMapper.toDomain(battle.status),
            winnerId: battle.winnerId ? new ProfileId(battle.winnerId) : null,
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
