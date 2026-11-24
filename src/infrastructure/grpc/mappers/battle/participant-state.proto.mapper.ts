import * as battleProto from "../../../../contracts/proto/battle";
import ParticipantStateEnum from "../../../../domain/battle/enums/participant-state.enum";

export class ParticipantStateProtoMapper {
    static toProto(state: ParticipantStateEnum): battleProto.ParticipantState {
        switch (state) {
            case ParticipantStateEnum.Active:
                return battleProto.ParticipantState.PARTICIPANT_ACTIVE;
            case ParticipantStateEnum.Eliminated:
                return battleProto.ParticipantState.PARTICIPANT_ELIMINATED;
            case ParticipantStateEnum.Left:
                return battleProto.ParticipantState.PARTICIPANT_LEFT;
            default:
                return battleProto.ParticipantState.PARTICIPANT_STATE_UNKNOWN;
        }
    }

    static toDomain(state: battleProto.ParticipantState): ParticipantStateEnum {
        switch (state) {
            case battleProto.ParticipantState.PARTICIPANT_ELIMINATED:
                return ParticipantStateEnum.Eliminated;
            case battleProto.ParticipantState.PARTICIPANT_LEFT:
                return ParticipantStateEnum.Left;
            default:
                return ParticipantStateEnum.Active;
        }
    }
}

export default ParticipantStateProtoMapper;
