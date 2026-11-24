import BattlePlayerIds from "./value-objects/battle-player-ids.vo";
import BattleStatus from "./value-objects/battle-status.vo";
import BattleStatusEnum from "./enums/battle-status.enum";
import BattleId from "./value-objects/battle-id.vo";
import ProfileId from "../profile/value-objects/profile-id.vo";
import BattleParticipantResult from "./value-objects/battle-participant-result.vo";

export type BattleEntityProps = {
    id?: BattleId;
    playerIds: BattlePlayerIds;
    status?: BattleStatus;
    winnerId?: ProfileId | null;
    participants?: BattleParticipantResult[];
    createdAt?: Date;
    updatedAt?: Date;
    finishedAt?: Date | null;
};

/**
 * Запись истории битвы: итог (статус, победитель, время начала и конца)
 * и статистика участников. Состояние арены не хранится.
 */
export class BattleEntity {
    constructor(
        readonly id: BattleId,
        readonly playerIds: BattlePlayerIds,
        public status: BattleStatus,
        readonly winnerId: ProfileId | null,
        readonly participants: BattleParticipantResult[],
        readonly createdAt: Date,
        readonly updatedAt: Date,
        public finishedAt: Date | null,
    ) {
    }

    static create(props: BattleEntityProps): BattleEntity {
        const now = new Date();

        return new BattleEntity(
            props.id ?? BattleId.create(),
            props.playerIds,
            props.status ?? new BattleStatus(BattleStatusEnum.Created),
            props.winnerId ?? null,
            props.participants ?? [],
            props.createdAt ?? now,
            props.updatedAt ?? now,
            props.finishedAt ?? null,
        );
    }

    static createNew(profileId: ProfileId): BattleEntity {
        return BattleEntity.create({playerIds: new BattlePlayerIds([profileId])});
    }

    cancel(now: Date = new Date()): BattleEntity {
        this.status = BattleStatus.create(BattleStatusEnum.Cancelled);
        this.finishedAt = this.finishedAt ?? now;
        return this;
    }

    timeout(now: Date = new Date()): BattleEntity {
        this.status = BattleStatus.create(BattleStatusEnum.TimeOut);
        this.finishedAt = this.finishedAt ?? now;
        return this;
    }

    final(): boolean {
        return this.finished()
            || this.status.equals(BattleStatus.create(BattleStatusEnum.Cancelled))
            || this.status.equals(BattleStatus.create(BattleStatusEnum.TimeOut));
    }

    finished(): boolean {
        return this.status.equals(BattleStatus.create(BattleStatusEnum.Finished));
    }
}

export default BattleEntity;
