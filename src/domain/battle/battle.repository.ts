import BattleEntity from "../battle/battle.entity";
import BattleId from "./value-objects/battle-id.vo";
import BattleStatus from "./value-objects/battle-status.vo";
import ProfileId from "../profile/value-objects/profile-id.vo";

export interface BattleRepository {

    findById(id: BattleId): Promise<BattleEntity | null>;

    findByIds(ids: BattleId[]): Promise<BattleEntity[]>;

    findStale(since: Date): Promise<BattleEntity[]>;

    save(user: BattleEntity): Promise<BattleEntity>;

    /**
     * Сохранить битву с учётом приоритета статусов: существующая запись
     * перезаписывается, только если её статус входит в battle.status.overwritableStatuses().
     * Проверка и запись атомарны. Новая битва создаётся. null — запись не изменена.
     */
    saveByStatusPriority(battle: BattleEntity): Promise<BattleEntity | null>;

    /**
     * Перевести битву в status с учётом приоритета статусов (атомарно);
     * finishedAt ставится, если ещё не задан. null — битвы нет или статус не изменён.
     */
    changeStatusByPriority(id: BattleId, status: BattleStatus, now: Date): Promise<BattleEntity | null>;

    findCreatedByProfileId(profileId: ProfileId): Promise<Set<BattleEntity> | null>;

    join(profileId: ProfileId, battleId: BattleId): Promise<BattleEntity | null>;

    findCreatedForProfile(profileId: ProfileId): Promise<BattleEntity | null>;

    findCreatedByProfile(battleId: BattleId, profileId: ProfileId): Promise<BattleEntity | null>;

}

export default BattleRepository;
