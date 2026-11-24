import * as battleProto from "../../../contracts/proto/battle";
import BattleEntity from "../../../domain/battle/battle.entity";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import BattlePlayerIds from "../../../domain/battle/value-objects/battle-player-ids.vo";
import BattleParticipantResult from "../../../domain/battle/value-objects/battle-participant-result.vo";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import BattleStatusProtoMapper from "./battle/battle-status.proto.mapper";
import ParticipantStateProtoMapper from "./battle/participant-state.proto.mapper";

export class BattleProtoMapper {
    /**
     * Запись истории → BattleObject. Состояние арены не хранится, поэтому
     * у участников заполнены только profileId, state и lives.
     */
    static toProto(battle: BattleEntity): battleProto.BattleObject {
        return battleProto.BattleObject.create({
            id: battle.id.value,
            playerIds: battle.playerIds.value.map(id => id.value),
            status: BattleStatusProtoMapper.toProto(battle.status),
            winnerId: battle.winnerId?.value ?? "",
            createdAt: battle.createdAt,
            updatedAt: battle.updatedAt,
            finishedAt: battle.finishedAt ?? undefined,
            participants: battle.participants.map(participant => battleProto.BattleParticipant.create({
                profileId: participant.profileId.value,
                state: ParticipantStateProtoMapper.toProto(participant.state),
                lives: participant.lives,
            })),
        });
    }

    /** BattleObject из engine → запись истории (итог и статистика участников). */
    static toDomain(battle: battleProto.BattleObject): BattleEntity {
        return BattleEntity.create({
            id: new BattleId(battle.id),
            playerIds: new BattlePlayerIds(battle.playerIds.map((id: string) => new ProfileId(id))),
            status: BattleStatusProtoMapper.toDomain(battle.status),
            winnerId: battle.winnerId ? new ProfileId(battle.winnerId) : null,
            participants: battle.participants.map(participant => BattleParticipantResult.create({
                profileId: new ProfileId(participant.profileId),
                state: ParticipantStateProtoMapper.toDomain(participant.state),
                lives: Math.max(0, participant.lives),
            })),
            createdAt: battle.createdAt,
            updatedAt: battle.updatedAt,
            finishedAt: battle.finishedAt ?? null,
        });
    }
}

export default BattleProtoMapper;
