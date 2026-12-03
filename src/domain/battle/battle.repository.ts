import BattleEntity from "../battle/battle.entity";
import BattleId from "./value-objects/battle-id.vo";
import BattleStatus from "./value-objects/battle-status.vo";
import ProfileId from "../profile/value-objects/profile-id.vo";
import BattleParticipantResult from "./value-objects/battle-participant-result.vo";

/** Снимок engine: статус и статистика участников. */
export type BattleSnapshot = {
    id: BattleId;
    status: BattleStatus;
    participants: BattleParticipantResult[];
};

export interface BattleRepository {

    findById(id: BattleId): Promise<BattleEntity | null>;

    findByIds(ids: BattleId[]): Promise<BattleEntity[]>;

    findStale(since: Date): Promise<BattleEntity[]>;

    /**
     * Битва (не завершённая), в которой игрок сейчас активный участник;
     * battleId — искать только в этой битве. Самая свежая, если таких несколько.
     */
    findActiveForProfile(profileId: ProfileId, battleId?: BattleId | null): Promise<BattleEntity | null>;

    /** Создать битву со свойствами, если её ещё нет (matchmaking.matched). Существующая не меняется. */
    createIfMissing(battle: BattleEntity): Promise<void>;

    /**
     * Сохранить свойства битвы (engine.battle_properties) с учётом приоритета
     * статусов: существующая запись перезаписывается, только если её статус входит
     * в battle.status.overwritableStatuses(). Участники не меняются.
     * Новая битва создаётся. null — запись не изменена.
     */
    saveProperties(battle: BattleEntity): Promise<BattleEntity | null>;

    /**
     * Сохранить снимок engine (статус и участников) с учётом приоритета статусов.
     * Битвы ещё нет — создаётся, состав берётся из участников. null — запись не изменена.
     */
    saveSnapshot(snapshot: BattleSnapshot): Promise<BattleEntity | null>;

    /**
     * Перевести битву в status с учётом приоритета статусов (атомарно);
     * finishedAt ставится, если ещё не задан. null — битвы нет или статус не изменён.
     */
    changeStatusByPriority(id: BattleId, status: BattleStatus, now: Date): Promise<BattleEntity | null>;
}

export default BattleRepository;
