import {ParticipantState} from "@prisma/client";
import ParticipantStateEnum from "../../../../domain/battle/enums/participant-state.enum";

export class ParticipantStateMapper {
    static toPersistence(state: ParticipantStateEnum): ParticipantState {
        switch (state) {
            case ParticipantStateEnum.Eliminated:
                return ParticipantState.Eliminated;
            case ParticipantStateEnum.Left:
                return ParticipantState.Left;
            default:
                return ParticipantState.Active;
        }
    }

    static toDomain(state: ParticipantState): ParticipantStateEnum {
        switch (state) {
            case ParticipantState.Eliminated:
                return ParticipantStateEnum.Eliminated;
            case ParticipantState.Left:
                return ParticipantStateEnum.Left;
            default:
                return ParticipantStateEnum.Active;
        }
    }
}

export default ParticipantStateMapper;
