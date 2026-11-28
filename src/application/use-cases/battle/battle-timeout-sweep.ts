import BattleRepository from "../../../domain/battle/battle.repository";
import BattleEntity from "../../../domain/battle/battle.entity";
import JobService from "../../../infrastructure/job/service";
import BattleProtoMapper from "../../../infrastructure/grpc/mappers/battle.proto.mapper";
import BattleStatus from "../../../domain/battle/value-objects/battle-status.vo";
import BattleStatusEnum from "../../../domain/battle/enums/battle-status.enum";

export class BattleTimeoutSweepUseCase {
    constructor(
        private readonly battleRepository: BattleRepository,
        private readonly jobService: JobService,
        private readonly battleTimeoutTopic: string,
        private readonly timeoutSeconds: number,
    ) {
    }

    /**
     * Баттлы, статус которых не менялся дольше `timeoutSeconds`, переводятся в TimeOut
     * и публикуются в Kafka (`battle.timeout`). Битва, успевшая завершиться
     * (FINISHED) после выборки, не трогается и не публикуется.
     */
    async execute(now: Date = new Date()): Promise<BattleEntity[]> {
        const since = new Date(now.getTime() - this.timeoutSeconds * 1000);

        const staleBattles = await this.battleRepository.findStale(since);

        const timedOutBattles: BattleEntity[] = [];

        for (const battle of staleBattles) {
            const savedBattle = await this.battleRepository.changeStatusByPriority(
                battle.id,
                BattleStatus.create(BattleStatusEnum.TimeOut),
                now,
            );

            if (!savedBattle) {
                continue;
            }

            await this.jobService.enqueue(
                this.battleTimeoutTopic,
                BattleProtoMapper.toProto(savedBattle),
            );

            timedOutBattles.push(savedBattle);
        }

        return timedOutBattles;
    }
}


export default BattleTimeoutSweepUseCase;
