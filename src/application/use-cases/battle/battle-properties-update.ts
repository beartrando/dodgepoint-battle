import BattleRepository from "../../../domain/battle/battle.repository";
import BattleEntity from "../../../domain/battle/battle.entity";
import GameEnum from "../../../domain/battle/enums/game.enum";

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

    /** training — тренировка (TASK-2): в истории игрока не показывается (TASK-59). */
    async matched(battle: BattleEntity, training: boolean = false, game: GameEnum = GameEnum.Dodgepoint): Promise<void> {
        await this.battleRepository.createIfMissing(battle, training, game);
    }

    async execute(battle: BattleEntity): Promise<BattleEntity | null> {
        return await this.battleRepository.saveProperties(battle);
    }
}

export default BattlePropertiesUpdateUseCase;
