import BattleRepository from "../../../domain/battle/battle.repository";
import BattleEntity from "../../../domain/battle/battle.entity";

/**
 * Снимок битвы от engine. Пишется с учётом приоритета статусов: FINISHED
 * перезаписывает любой статус, а запоздавший снимок идущей битвы не оживляет
 * уже завершённую (отменённую, истёкшую). null — снимок не применён.
 */
export class BattleUpdateUseCase {
    constructor(
        private readonly battleRepository: BattleRepository,
    ) {
    }

    async execute(battle: BattleEntity): Promise<BattleEntity | null> {
        return await this.battleRepository.saveByStatusPriority(battle);
    }
}


export default BattleUpdateUseCase;
