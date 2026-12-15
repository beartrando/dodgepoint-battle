import * as battleProto from "../../../contracts/proto/battle";
import BattleEntity from "../../../domain/battle/battle.entity";
import {BattleSnapshot} from "../../../domain/battle/battle.repository";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import BattlePlayerIds from "../../../domain/battle/value-objects/battle-player-ids.vo";
import BattleParticipantResult from "../../../domain/battle/value-objects/battle-participant-result.vo";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import BattleStatusProtoMapper from "./battle/battle-status.proto.mapper";
import ExitReasonProtoMapper from "./battle/exit-reason.proto.mapper";
import BattleRatingRow from "../../../domain/battle/value-objects/battle-rating-row.vo";
import ParticipantStateProtoMapper from "./battle/participant-state.proto.mapper";

const date = (value: Date | string | undefined): Date | undefined => (value ? new Date(value) : undefined);

export class BattleProtoMapper {
    /**
     * Битва → BattleObject. Состояние арены не хранится, поэтому
     * у участников заполнены только profileId, state и lives.
     */
    static toProto(battle: BattleEntity): battleProto.BattleObject {
        return battleProto.BattleObject.create({
            id: battle.id.value,
            status: BattleStatusProtoMapper.toProto(battle.status),
            participants: battle.participants.map(participant => battleProto.BattleParticipant.create({
                profileId: participant.profileId.value,
                state: ParticipantStateProtoMapper.toProto(participant.state),
                lives: participant.lives,
            })),
        });
    }

    static toProperties(battle: BattleEntity): battleProto.BattleProperties {
        return battleProto.BattleProperties.create({
            id: battle.id.value,
            status: BattleStatusProtoMapper.toProto(battle.status),
            playerIds: battle.playerIds.value.map(id => id.value),
            botIds: battle.botIds.map(id => id.value),
            activePlayerIds: battle.activePlayerIds.map(id => id.value),
            rating: battle.rating.map(row => battleProto.BattleRatingRow.create({
                profileId: row.profileId.value,
                hitsDealt: row.hitsDealt,
                hitsTaken: row.hitsTaken,
                eliminations: row.eliminations,
            })),
            map: battle.map ? battleProto.BattleMap.create(battle.map) : undefined,
            createdAt: battle.createdAt,
            finishedAt: battle.finishedAt ?? undefined,
        });
    }

    /** Свойства битвы (matchmaking.matched, engine.battle_properties) → битва без участников. */
    static fromProperties(properties: battleProto.BattleProperties): BattleEntity {
        return BattleEntity.create({
            id: new BattleId(properties.id),
            playerIds: new BattlePlayerIds((properties.playerIds ?? []).map((id: string) => new ProfileId(id))),
            botIds: (properties.botIds ?? []).map((id: string) => new ProfileId(id)),
            activePlayerIds: (properties.activePlayerIds ?? []).map((id: string) => new ProfileId(id)),
            rating: (properties.rating ?? []).map(row => BattleRatingRow.create({
                profileId: new ProfileId(row.profileId),
                hitsDealt: row.hitsDealt,
                hitsTaken: row.hitsTaken,
                eliminations: row.eliminations,
            })),
            status: BattleStatusProtoMapper.toDomain(properties.status),
            map: properties.map?.width && properties.map?.height
                ? {width: properties.map.width, height: properties.map.height}
                : null,
            createdAt: date(properties.createdAt),
            finishedAt: date(properties.finishedAt) ?? null,
        });
    }

    /** Снимок engine (engine.battle_updated) → статус и статистика участников. */
    static toSnapshot(battle: battleProto.BattleObject): BattleSnapshot {
        return {
            id: new BattleId(battle.id),
            status: BattleStatusProtoMapper.toDomain(battle.status),
            participants: (battle.participants ?? []).map(participant => {
                const state = ParticipantStateProtoMapper.toDomain(participant.state);

                return BattleParticipantResult.create({
                    profileId: new ProfileId(participant.profileId),
                    state,
                    lives: Math.max(0, participant.lives ?? 0),
                    exitReason: ExitReasonProtoMapper.toDomain(participant.exitReason, state),
                });
            }),
        };
    }
}

export default BattleProtoMapper;
