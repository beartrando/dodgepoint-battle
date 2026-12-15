import BattleRepository from "../../../domain/battle/battle.repository";
import BattleHistory, {BattleDetails, HistoryItem, PlayerStats} from "../../../domain/battle/history";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import GameEnum from "../../../domain/battle/enums/game.enum";

export const HISTORY_DEFAULT_LIMIT = 20;
export const HISTORY_MAX_LIMIT = 100;

/**
 * История боёв игрока, детали боя и статистика (TASK-59). Тренировки не входят;
 * история и статистика — по игре клиента (TASK-60).
 * Страницы — по времени создания битвы: nextBefore — создание последней битвы
 * страницы; страница неполная — null (дальше пусто).
 */
export class BattleHistoryUseCase {
    constructor(
        private readonly battleRepository: BattleRepository,
    ) {
    }

    async history(
        profileId: ProfileId,
        limit: number,
        before: Date | null,
        now: Date = new Date(),
        game: GameEnum = GameEnum.Dodgepoint,
    ): Promise<{items: HistoryItem[]; nextBefore: Date | null}> {
        const take = Math.min(HISTORY_MAX_LIMIT, limit > 0 ? limit : HISTORY_DEFAULT_LIMIT);
        const rows = await this.battleRepository.history(profileId, take, before, game);

        return {
            items: rows.map(row => BattleHistory.item(row, now)),
            nextBefore: rows.length === take ? rows[rows.length - 1].battleCreatedAt : null,
        };
    }

    async details(id: BattleId): Promise<BattleDetails | null> {
        const row = await this.battleRepository.details(id);

        return row ? BattleHistory.details(row) : null;
    }

    async stats(profileId: ProfileId, game: GameEnum = GameEnum.Dodgepoint): Promise<PlayerStats> {
        return BattleHistory.stats(await this.battleRepository.participations(profileId, game));
    }
}

export default BattleHistoryUseCase;
