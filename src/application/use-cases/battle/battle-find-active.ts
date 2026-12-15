import BattleRepository from "../../../domain/battle/battle.repository";
import BattleEntity from "../../../domain/battle/battle.entity";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import GameEnum from "../../../domain/battle/enums/game.enum";

/**
 * Идущая битва, в которой игрок активен (для initBattle). null — такой нет:
 * игрок ещё в очереди matchmaking, только принят в битву или из неё выбыл.
 */
export class BattleFindActiveUseCase {
    constructor(
        private readonly battleRepository: BattleRepository,
    ) {
    }

    /** game — только битвы этой игры (TASK-60): клиент другой игры её не видит. */
    async execute(profileId: ProfileId, battleId?: BattleId | null, game: GameEnum = GameEnum.Dodgepoint): Promise<BattleEntity | null> {
        return this.battleRepository.findActiveForProfile(profileId, battleId, game);
    }
}

export default BattleFindActiveUseCase;
