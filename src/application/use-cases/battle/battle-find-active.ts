import BattleRepository from "../../../domain/battle/battle.repository";
import BattleEntity from "../../../domain/battle/battle.entity";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";

/**
 * Идущая битва, в которой игрок активен (для initBattle). null — такой нет:
 * игрок ещё в очереди matchmaking, только принят в битву или из неё выбыл.
 */
export class BattleFindActiveUseCase {
    constructor(
        private readonly battleRepository: BattleRepository,
    ) {
    }

    async execute(profileId: ProfileId, battleId?: BattleId | null): Promise<BattleEntity | null> {
        return this.battleRepository.findActiveForProfile(profileId, battleId);
    }
}

export default BattleFindActiveUseCase;
