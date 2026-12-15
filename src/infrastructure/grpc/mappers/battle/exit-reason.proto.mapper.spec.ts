import * as battleProto from "../../../../contracts/proto/battle";
import BattleProtoMapper from "../battle.proto.mapper";
import ExitReasonProtoMapper from "./exit-reason.proto.mapper";
import ParticipantExitReasonEnum from "../../../../domain/battle/enums/participant-exit-reason.enum";
import ParticipantStateEnum from "../../../../domain/battle/enums/participant-state.enum";

/** Причина ухода участника из снимка engine (TASK-58). */

describe("ExitReasonProtoMapper (TASK-58)", () => {
    it("причина engine → домен", () => {
        expect(ExitReasonProtoMapper.toDomain(battleProto.ParticipantExitReason.EXIT_DISCONNECTED, ParticipantStateEnum.Left))
            .toBe(ParticipantExitReasonEnum.Disconnected);
        expect(ExitReasonProtoMapper.toDomain(battleProto.ParticipantExitReason.EXIT_BATTLE_FINISHED, ParticipantStateEnum.Active))
            .toBe(ParticipantExitReasonEnum.BattleFinished);
        expect(ExitReasonProtoMapper.toDomain(battleProto.ParticipantExitReason.EXIT_NOT_STARTED, ParticipantStateEnum.Left))
            .toBe(ParticipantExitReasonEnum.NotStarted);
    });

    it("старый engine без причины — по состоянию; в бою — null", () => {
        const none = battleProto.ParticipantExitReason.EXIT_REASON_UNSPECIFIED;

        expect(ExitReasonProtoMapper.toDomain(none, ParticipantStateEnum.Eliminated)).toBe(ParticipantExitReasonEnum.Eliminated);
        expect(ExitReasonProtoMapper.toDomain(undefined, ParticipantStateEnum.Left)).toBe(ParticipantExitReasonEnum.Left);
        expect(ExitReasonProtoMapper.toDomain(none, ParticipantStateEnum.Active)).toBeNull();
    });

    it("снимок: причина у каждого участника", () => {
        const snapshot = BattleProtoMapper.toSnapshot(battleProto.BattleObject.create({
            id: "b1",
            status: battleProto.BattleStatus.STARTED,
            participants: [
                {profileId: "a", state: battleProto.ParticipantState.PARTICIPANT_ACTIVE, lives: 3},
                {profileId: "b", state: battleProto.ParticipantState.PARTICIPANT_LEFT, exitReason: battleProto.ParticipantExitReason.EXIT_IDLE},
            ],
        }));

        expect(snapshot.participants.map(p => p.exitReason)).toEqual([null, ParticipantExitReasonEnum.Idle]);
    });
});
