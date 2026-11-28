import BattleRepository from "../../../domain/battle/battle.repository";
import BattleEntity from "../../../domain/battle/battle.entity";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import BattleStatus from "../../../domain/battle/value-objects/battle-status.vo";
import BattleStatusEnum from "../../../domain/battle/enums/battle-status.enum";

/**
 * Битва убрана из engine: если она ещё не завершена, она отменяется.
 * FINISHED не перезаписывается — ни уже сохранённый, ни записанный конкурентно.
 */
export class BattleTerminateUseCase {
    constructor(
        private readonly battleRepository: BattleRepository,
    ) {
    }

    async execute(battleId: BattleId, now: Date = new Date()): Promise<BattleEntity | null> {
        return await this.battleRepository.changeStatusByPriority(
            battleId,
            BattleStatus.create(BattleStatusEnum.Cancelled),
            now,
        );
    }
}


export default BattleTerminateUseCase;
