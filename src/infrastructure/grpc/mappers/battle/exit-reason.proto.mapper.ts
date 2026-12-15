import * as battleProto from "../../../../contracts/proto/battle";
import ParticipantExitReasonEnum from "../../../../domain/battle/enums/participant-exit-reason.enum";
import ParticipantStateEnum from "../../../../domain/battle/enums/participant-state.enum";

const REASONS: Partial<Record<battleProto.ParticipantExitReason, ParticipantExitReasonEnum>> = {
    [battleProto.ParticipantExitReason.EXIT_ELIMINATED]: ParticipantExitReasonEnum.Eliminated,
    [battleProto.ParticipantExitReason.EXIT_LEFT]: ParticipantExitReasonEnum.Left,
    [battleProto.ParticipantExitReason.EXIT_DISCONNECTED]: ParticipantExitReasonEnum.Disconnected,
    [battleProto.ParticipantExitReason.EXIT_IDLE]: ParticipantExitReasonEnum.Idle,
    [battleProto.ParticipantExitReason.EXIT_NOT_STARTED]: ParticipantExitReasonEnum.NotStarted,
    [battleProto.ParticipantExitReason.EXIT_BATTLE_FINISHED]: ParticipantExitReasonEnum.BattleFinished,
};

/**
 * Причина ухода участника из снимка engine (TASK-58). Старый engine причину не
 * присылает — она выводится из состояния: выбыл, вышел; в бою — null.
 */
export class ExitReasonProtoMapper {
    static toDomain(reason: battleProto.ParticipantExitReason | undefined, state: ParticipantStateEnum): ParticipantExitReasonEnum | null {
        const mapped = reason !== undefined ? REASONS[reason] : undefined;

        if (mapped) {
            return mapped;
        }

        switch (state) {
            case ParticipantStateEnum.Eliminated:
                return ParticipantExitReasonEnum.Eliminated;
            case ParticipantStateEnum.Left:
                return ParticipantExitReasonEnum.Left;
            default:
                return null;
        }
    }
}

export default ExitReasonProtoMapper;
