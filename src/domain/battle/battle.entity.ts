import BattlePlayerIds from "./value-objects/battle-player-ids.vo";
import BattleStatus from "./value-objects/battle-status.vo";
import BattleStatusEnum from "./enums/battle-status.enum";
import BattleId from "./value-objects/battle-id.vo";
import ProfileId from "../profile/value-objects/profile-id.vo";
import BattleParticipantResult from "./value-objects/battle-participant-result.vo";
import BattleRatingRow from "./value-objects/battle-rating-row.vo";

/** Карта арены (размер задаёт engine). */
export type BattleMapSize = {
    width: number;
    height: number;
};

export type BattleEntityProps = {
    id?: BattleId;
    playerIds: BattlePlayerIds;
    botIds?: ProfileId[];
    activePlayerIds?: ProfileId[];
    rating?: BattleRatingRow[];
    status?: BattleStatus;
    map?: BattleMapSize | null;
    participants?: BattleParticipantResult[];
    createdAt?: Date;
    updatedAt?: Date;
    finishedAt?: Date | null;
};

/**
 * Битва: свойства (состав, боты, статус, карта, время начала и конца) и статистика
 * участников по последнему снимку engine. Состояние арены не хранится.
 */
export class BattleEntity {
    constructor(
        readonly id: BattleId,
        readonly playerIds: BattlePlayerIds,
        readonly botIds: ProfileId[],
        /** Кто сейчас в битве (по последним свойствам). */
        readonly activePlayerIds: ProfileId[],
        /** Рейтинг битвы по последним свойствам engine (DODGEPOINT-19). */
        readonly rating: BattleRatingRow[],
        public status: BattleStatus,
        /** Пусто, пока битва не в engine. */
        readonly map: BattleMapSize | null,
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
            props.botIds ?? [],
            props.activePlayerIds ?? [],
            props.rating ?? [],
            props.status ?? new BattleStatus(BattleStatusEnum.Created),
            props.map ?? null,
            props.participants ?? [],
            props.createdAt ?? now,
            props.updatedAt ?? now,
            props.finishedAt ?? null,
        );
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
