import UserId from "../../user/value-objects/user-id.vo";

/** Состав участников битвы. Количество определяет matchmaking. */
export class BattlePlayerIds {
    constructor(
        readonly value: readonly UserId[],
    ) {
        if (value.length < 1) {
            throw new Error("Battle must contain at least one player");
        }

        if (new Set(value.map(id => id.value)).size !== value.length) {
            throw new Error("Players must be different");
        }
    }
}

export default BattlePlayerIds;
