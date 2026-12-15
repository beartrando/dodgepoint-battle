import ProfileId from "../../profile/value-objects/profile-id.vo";
import ParticipantStateEnum from "../enums/participant-state.enum";
import ParticipantExitReasonEnum from "../enums/participant-exit-reason.enum";

export type BattleParticipantResultProps = {
    profileId: ProfileId;
    state: ParticipantStateEnum;
    lives: number;
    /** Почему не в бою (TASK-58); null — в бою. */
    exitReason?: ParticipantExitReasonEnum | null;
};

/** Статистика участника битвы: состояние и оставшиеся жизни. */
export class BattleParticipantResult {
    private constructor(
        readonly profileId: ProfileId,
        readonly state: ParticipantStateEnum,
        readonly lives: number,
        readonly exitReason: ParticipantExitReasonEnum | null = null,
    ) {
        if (!Number.isInteger(lives) || lives < 0) {
            throw new Error("Lives must be a non-negative integer");
        }
    }

    static create(props: BattleParticipantResultProps): BattleParticipantResult {
        return new BattleParticipantResult(props.profileId, props.state, props.lives, props.exitReason ?? null);
    }
}

export default BattleParticipantResult;
