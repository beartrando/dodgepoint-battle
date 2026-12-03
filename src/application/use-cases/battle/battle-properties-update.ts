import BattleRepository from "../../../domain/battle/battle.repository";
import BattleEntity from "../../../domain/battle/battle.entity";

/**
 * Свойства битвы. Из matchmaking.matched битва только создаётся, если её ещё нет:
 * статус MATCHED не должен откатывать уже идущую битву. Из engine.battle_properties
 * (раз в секунду) свойства перезаписываются с учётом приоритета статусов —
 * они же продлевают жизнь идущей битвы для timeout-sweep.
 */
export class BattlePropertiesUpdateUseCase {
    constructor(
        private readonly battleRepository: BattleRepository,
    ) {
    }

    async matched(battle: BattleEntity): Promise<void> {
        await this.battleRepository.createIfMissing(battle);
    }

    async execute(battle: BattleEntity): Promise<BattleEntity | null> {
        return await this.battleRepository.saveProperties(battle);
    }
}

export default BattlePropertiesUpdateUseCase;
