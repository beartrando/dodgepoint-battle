import BattleTimeoutSweepUseCase from "./battle-timeout-sweep";
import BattleEntity from "../../../domain/battle/battle.entity";
import BattleStatusEnum from "../../../domain/battle/enums/battle-status.enum";
import BattlePlayerIds from "../../../domain/battle/value-objects/battle-player-ids.vo";
import BattleStatus from "../../../domain/battle/value-objects/battle-status.vo";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import type BattleRepository from "../../../domain/battle/battle.repository";
import type JobService from "../../../infrastructure/job/service";
import * as battleProto from "../../../contracts/proto/battle";

const NOW = new Date("2026-01-01T00:10:00.000Z");

const makeBattle = (status: BattleStatusEnum): BattleEntity => BattleEntity.create({
    playerIds: new BattlePlayerIds([new ProfileId("profile-1")]),
    status: BattleStatus.create(status),
});

/** Репозиторий в памяти: changeStatusByPriority учитывает приоритет, как настоящий. */
function build(stale: BattleEntity[], current: Map<string, BattleStatusEnum> = new Map()) {
    const enqueued: Array<{topic: string; data: battleProto.BattleObject}> = [];

    const repository = {
        findStale: jest.fn().mockResolvedValue(stale),
        changeStatusByPriority: jest.fn(async (id: BattleId, status: BattleStatus, now: Date) => {
            const battle = stale.find(b => b.id.equals(id))!;
            const stored = current.get(id.value) ?? battle.status.value;

            if (!status.overwritableStatuses().includes(stored)) {
                return null;
            }

            return BattleEntity.create({
                id: battle.id,
                playerIds: battle.playerIds,
                status,
                finishedAt: now,
            });
        }),
    } as unknown as BattleRepository;

    const jobService = {
        enqueue: jest.fn(async (topic: string, data: battleProto.BattleObject) => {
            enqueued.push({topic, data});
            return 1;
        }),
    } as unknown as JobService;

    return {useCase: new BattleTimeoutSweepUseCase(repository, jobService, "battle.timeout", 180), repository, enqueued};
}

describe("BattleTimeoutSweepUseCase", () => {
    it("ищет битвы, не обновлявшиеся дольше timeoutSeconds", async () => {
        const {useCase, repository} = build([]);

        await useCase.execute(NOW);

        expect(repository.findStale).toHaveBeenCalledWith(new Date(NOW.getTime() - 180_000));
    });

    it("переводит устаревшие битвы в TimeOut и публикует их", async () => {
        const first = makeBattle(BattleStatusEnum.Started);
        const second = makeBattle(BattleStatusEnum.Matched);
        const {useCase, enqueued} = build([first, second]);

        const result = await useCase.execute(NOW);

        expect(result.map(b => b.status.value)).toEqual([BattleStatusEnum.TimeOut, BattleStatusEnum.TimeOut]);
        expect(enqueued.map(e => [e.topic, e.data.id, e.data.status])).toEqual([
            ["battle.timeout", first.id.value, battleProto.BattleStatus.TIMEOUT],
            ["battle.timeout", second.id.value, battleProto.BattleStatus.TIMEOUT],
        ]);
    });

    it("не трогает и не публикует битву, успевшую получить FINISHED", async () => {
        const battle = makeBattle(BattleStatusEnum.Started);
        const {useCase, enqueued} = build([battle], new Map([[battle.id.value, BattleStatusEnum.Finished]]));

        const result = await useCase.execute(NOW);

        expect(result).toEqual([]);
        expect(enqueued).toEqual([]);
    });
});
