import ProfileId from "../../profile/value-objects/profile-id.vo";

/**
 * Строка рейтинга битвы (DODGEPOINT-19): счётчики участника за сессию в битве.
 * Считает engine; battle хранит последний рейтинг из свойств.
 */
export class BattleRatingRow {
    constructor(
        readonly profileId: ProfileId,
        readonly hitsDealt: number,
        readonly hitsTaken: number,
        readonly eliminations: number,
    ) {
    }

    static create(props: { profileId: ProfileId; hitsDealt?: number; hitsTaken?: number; eliminations?: number }): BattleRatingRow {
        return new BattleRatingRow(props.profileId, props.hitsDealt ?? 0, props.hitsTaken ?? 0, props.eliminations ?? 0);
    }
}

export default BattleRatingRow;
