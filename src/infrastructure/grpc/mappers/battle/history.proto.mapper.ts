import * as battleProto from "../../../../contracts/proto/battle";
import {BattleDetails, HistoryItem, PlayerStats} from "../../../../domain/battle/history";
import ParticipantExitReasonEnum from "../../../../domain/battle/enums/participant-exit-reason.enum";

const REASON: Record<ParticipantExitReasonEnum, battleProto.ParticipantExitReason> = {
    [ParticipantExitReasonEnum.Eliminated]: battleProto.ParticipantExitReason.EXIT_ELIMINATED,
    [ParticipantExitReasonEnum.Left]: battleProto.ParticipantExitReason.EXIT_LEFT,
    [ParticipantExitReasonEnum.Disconnected]: battleProto.ParticipantExitReason.EXIT_DISCONNECTED,
    [ParticipantExitReasonEnum.Idle]: battleProto.ParticipantExitReason.EXIT_IDLE,
    [ParticipantExitReasonEnum.NotStarted]: battleProto.ParticipantExitReason.EXIT_NOT_STARTED,
    [ParticipantExitReasonEnum.BattleFinished]: battleProto.ParticipantExitReason.EXIT_BATTLE_FINISHED,
};

/** История боёв, детали боя, статистика игрока (TASK-59) → proto. */
export class HistoryProtoMapper {
    static reason(reason: ParticipantExitReasonEnum | null): battleProto.ParticipantExitReason {
        return reason ? REASON[reason] : battleProto.ParticipantExitReason.EXIT_REASON_UNSPECIFIED;
    }

    static history(items: HistoryItem[], nextBefore: Date | null): battleProto.BattleHistory {
        return battleProto.BattleHistory.create({
            items: items.map(item => battleProto.BattleHistoryItem.create({
                battleId: item.battleId,
                startedAt: item.startedAt,
                durationSeconds: item.durationSeconds,
                participants: item.participants,
                exitReason: HistoryProtoMapper.reason(item.exitReason),
                hitsDealt: item.hitsDealt,
                hitsTaken: item.hitsTaken,
                eliminations: item.eliminations,
            })),
            nextBefore: nextBefore ?? undefined,
        });
    }

    static details(details: BattleDetails): battleProto.BattleDetails {
        return battleProto.BattleDetails.create({
            battleId: details.battleId,
            startedAt: details.startedAt,
            finishedAt: details.finishedAt ?? undefined,
            participants: details.participants.map(p => battleProto.BattleDetailsParticipant.create({
                profileId: p.profileId,
                hitsDealt: p.hitsDealt,
                hitsTaken: p.hitsTaken,
                eliminations: p.eliminations,
                exitReason: HistoryProtoMapper.reason(p.exitReason),
            })),
        });
    }

    static stats(stats: PlayerStats): battleProto.BattleStats {
        return battleProto.BattleStats.create(stats);
    }
}

export default HistoryProtoMapper;
