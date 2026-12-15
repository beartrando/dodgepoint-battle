import ParticipantExitReasonEnum from "./enums/participant-exit-reason.enum";
import ParticipantStateEnum from "./enums/participant-state.enum";

/** Вход участника (battle_participant_entries). */
export type EntryRow = {
    joinedAt: Date;
    leftAt: Date | null;
    exitReason: ParticipantExitReasonEnum | null;
};

/** Участие в бою: строка battle_participants с битвой и входами участника. */
export type ParticipationRow = {
    battleId: string;
    profileId: string;
    state: ParticipantStateEnum;
    hitsDealt: number;
    hitsTaken: number;
    eliminations: number;
    battleCreatedAt: Date;
    battleFinishedAt: Date | null;
    /** Битва завершена, отменена или истекла. */
    battleFinal: boolean;
    participantsCount: number;
    /** По времени входа. */
    entries: EntryRow[];
};

export type BattleDetailsRow = {
    battleId: string;
    createdAt: Date;
    finishedAt: Date | null;
    final: boolean;
    participants: Omit<ParticipationRow, "battleId" | "battleCreatedAt" | "battleFinishedAt" | "battleFinal" | "participantsCount">[];
};

export type HistoryItem = {
    battleId: string;
    startedAt: Date;
    durationSeconds: number;
    participants: number;
    /** null — ещё в бою. */
    exitReason: ParticipantExitReasonEnum | null;
    hitsDealt: number;
    hitsTaken: number;
    eliminations: number;
};

export type DetailsParticipant = {
    profileId: string;
    hitsDealt: number;
    hitsTaken: number;
    eliminations: number;
    exitReason: ParticipantExitReasonEnum | null;
};

export type BattleDetails = {
    battleId: string;
    startedAt: Date;
    finishedAt: Date | null;
    participants: DetailsParticipant[];
};

export type PlayerStats = {
    battles: number;
    survived: number;
    eliminations: number;
    hitsDealt: number;
    hitsTaken: number;
    bestEliminations: number;
    bestBattleId: string;
};

/**
 * История боёв и статистика игрока (TASK-59) по участиям (TASK-58).
 * Бои до TASK-58 без входов: начало — создание битвы, длительность — до её конца,
 * итог — по состоянию участника.
 */
export class BattleHistory {
    /** Как закончил: последний вход; без входов — по состоянию; в бою — null (или «бой закончился», если битва закрыта). */
    static exitReason(
        state: ParticipantStateEnum,
        entries: EntryRow[],
        battleFinal: boolean,
    ): ParticipantExitReasonEnum | null {
        const last = entries[entries.length - 1];

        if (last) {
            return last.leftAt === null
                ? (battleFinal ? ParticipantExitReasonEnum.BattleFinished : null)
                : last.exitReason;
        }

        switch (state) {
            case ParticipantStateEnum.Eliminated:
                return ParticipantExitReasonEnum.Eliminated;
            case ParticipantStateEnum.Left:
                return ParticipantExitReasonEnum.Left;
            default:
                return battleFinal ? ParticipantExitReasonEnum.BattleFinished : null;
        }
    }

    static item(row: ParticipationRow, now: Date): HistoryItem {
        const first = row.entries[0];
        const seconds = row.entries.length
            ? row.entries.reduce((sum, e) => sum + Math.max(0, ((e.leftAt ?? row.battleFinishedAt ?? now).getTime() - e.joinedAt.getTime()) / 1000), 0)
            : Math.max(0, ((row.battleFinishedAt ?? now).getTime() - row.battleCreatedAt.getTime()) / 1000);

        return {
            battleId: row.battleId,
            startedAt: first?.joinedAt ?? row.battleCreatedAt,
            durationSeconds: Math.round(seconds),
            participants: row.participantsCount,
            exitReason: BattleHistory.exitReason(row.state, row.entries, row.battleFinal),
            hitsDealt: row.hitsDealt,
            hitsTaken: row.hitsTaken,
            eliminations: row.eliminations,
        };
    }

    static details(row: BattleDetailsRow): BattleDetails {
        const firstJoin = row.participants
            .flatMap(p => p.entries.map(e => e.joinedAt.getTime()))
            .reduce((min, t) => Math.min(min, t), Number.POSITIVE_INFINITY);

        return {
            battleId: row.battleId,
            startedAt: Number.isFinite(firstJoin) ? new Date(firstJoin) : row.createdAt,
            finishedAt: row.finishedAt,
            participants: row.participants
                .map(p => ({
                    profileId: p.profileId,
                    hitsDealt: p.hitsDealt,
                    hitsTaken: p.hitsTaken,
                    eliminations: p.eliminations,
                    exitReason: BattleHistory.exitReason(p.state, p.entries, row.final),
                }))
                .sort((a, b) => b.eliminations - a.eliminations || b.hitsDealt - a.hitsDealt || a.hitsTaken - b.hitsTaken),
        };
    }

    static stats(rows: ParticipationRow[]): PlayerStats {
        const stats: PlayerStats = {
            battles: rows.length,
            survived: 0,
            eliminations: 0,
            hitsDealt: 0,
            hitsTaken: 0,
            bestEliminations: 0,
            bestBattleId: "",
        };

        for (const row of rows) {
            if (BattleHistory.exitReason(row.state, row.entries, row.battleFinal) === ParticipantExitReasonEnum.BattleFinished) {
                stats.survived++;
            }

            stats.eliminations += row.eliminations;
            stats.hitsDealt += row.hitsDealt;
            stats.hitsTaken += row.hitsTaken;

            if (row.eliminations > stats.bestEliminations) {
                stats.bestEliminations = row.eliminations;
                stats.bestBattleId = row.battleId;
            }
        }

        return stats;
    }
}

export default BattleHistory;
