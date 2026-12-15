import ParticipantExitReasonEnum from "../enums/participant-exit-reason.enum";

/** Открытый вход участника (left_at пусто). */
export type OpenEntry = { id: string; profileId: string };

/** Участник в снимке: exitReason null — в бою. */
export type EntryParticipant = { profileId: string; exitReason: ParticipantExitReasonEnum | null };

export type EntryChanges = {
    /** Новые входы: participant в бою, открытого входа нет. */
    open: { profileId: string; joinedAt: Date; leftAt: Date | null; exitReason: ParticipantExitReasonEnum | null }[];
    /** Закрыть открытые входы. */
    close: { id: string; leftAt: Date; exitReason: ParticipantExitReasonEnum }[];
};

/**
 * История входов участника (TASK-58): строка на каждый вход, повторный вход —
 * новая строка. По снимку engine:
 *  - в бою, открытого входа нет — вход открывается;
 *  - не в бою, вход открыт — закрывается с причиной;
 *  - не подключился за start timeout и входов не было — строка сразу закрыта
 *    (принят, но так и не вошёл);
 *  - битва закрыта (finished) — все открытые входы закрываются «бой закончился».
 * hadEntry — у кого уже есть хоть один вход в битве.
 */
export class ParticipantEntries {
    static plan(
        participants: EntryParticipant[],
        openEntries: OpenEntry[],
        hadEntry: Set<string>,
        now: Date,
        battleClosed: boolean,
    ): EntryChanges {
        const open = new Map(openEntries.map(entry => [entry.profileId, entry]));
        const changes: EntryChanges = {open: [], close: []};

        for (const participant of participants) {
            const entry = open.get(participant.profileId);
            const reason = participant.exitReason
                ?? (battleClosed ? ParticipantExitReasonEnum.BattleFinished : null);

            if (reason === null) {
                if (!entry) {
                    changes.open.push({profileId: participant.profileId, joinedAt: now, leftAt: null, exitReason: null});
                }
                continue;
            }

            if (entry) {
                changes.close.push({id: entry.id, leftAt: now, exitReason: reason});
                open.delete(participant.profileId);
            } else if (reason === ParticipantExitReasonEnum.NotStarted && !hadEntry.has(participant.profileId)) {
                changes.open.push({profileId: participant.profileId, joinedAt: now, leftAt: now, exitReason: reason});
            }
        }

        if (battleClosed) {
            // Участник пропал из снимка (engine потерял битву) — его вход тоже закрыт.
            for (const entry of open.values()) {
                if (!participants.some(p => p.profileId === entry.profileId)) {
                    changes.close.push({id: entry.id, leftAt: now, exitReason: ParticipantExitReasonEnum.BattleFinished});
                }
            }
        }

        return changes;
    }
}

export default ParticipantEntries;
