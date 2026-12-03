import BattleRepository, {BattleSnapshot} from "../../../domain/battle/battle.repository";
import BattleEntity from "../../../domain/battle/battle.entity";

/**
 * Снимок битвы от engine (engine.battle_updated): статус и статистика участников.
 * Пишется с учётом приоритета статусов: FINISHED перезаписывает любой статус,
 * а запоздавший снимок идущей битвы не оживляет уже завершённую (отменённую,
 * истёкшую). null — снимок не применён.
 */
export class BattleUpdateUseCase {
    constructor(
        private readonly battleRepository: BattleRepository,
    ) {
    }

    async execute(snapshot: BattleSnapshot): Promise<BattleEntity | null> {
        return await this.battleRepository.saveSnapshot(snapshot);
    }
}


export default BattleUpdateUseCase;
