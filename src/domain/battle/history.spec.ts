import BattleHistory, {ParticipationRow} from "./history";
import ParticipantExitReasonEnum from "./enums/participant-exit-reason.enum";
import ParticipantStateEnum from "./enums/participant-state.enum";
import BattleHistoryUseCase from "../../application/use-cases/battle/battle-history";
import BattleRepository from "./battle.repository";
import ProfileId from "../profile/value-objects/profile-id.vo";
import BattleId from "./value-objects/battle-id.vo";

/** История боёв и статистика игрока (TASK-59). */

const T = (s: number) => new Date(Date.UTC(2026, 0, 1, 0, 0, s));
const R = ParticipantExitReasonEnum;

const row = (over: Partial<ParticipationRow> = {}): ParticipationRow => ({
    battleId: "b1",
    profileId: "me",
    state: ParticipantStateEnum.Active,
    hitsDealt: 3,
    hitsTaken: 1,
    eliminations: 1,
    battleCreatedAt: T(0),
    battleFinishedAt: T(100),
    battleFinal: true,
    participantsCount: 6,
    entries: [],
    ...over,
});

describe("BattleHistory (TASK-59)", () => {
    it("строка истории: начало — первый вход, длительность — сумма входов, итог — последний выход", () => {
        const item = BattleHistory.item(row({
            entries: [
                {joinedAt: T(10), leftAt: T(30), exitReason: R.Disconnected},
                {joinedAt: T(40), leftAt: T(70), exitReason: R.Eliminated},
            ],
        }), T(200));

        expect(item).toEqual({
            battleId: "b1", startedAt: T(10), durationSeconds: 50, participants: 6,
            exitReason: R.Eliminated, hitsDealt: 3, hitsTaken: 1, eliminations: 1,
        });
    });

    it("в бою: открытый вход — до сейчас, итог null; битва закрыта — «бой закончился» до её конца", () => {
        const open = {entries: [{joinedAt: T(10), leftAt: null, exitReason: null}]};

        expect(BattleHistory.item(row({...open, battleFinal: false, battleFinishedAt: null}), T(25)))
            .toMatchObject({durationSeconds: 15, exitReason: null});
        expect(BattleHistory.item(row(open), T(500)))
            .toMatchObject({durationSeconds: 90, exitReason: R.BattleFinished});
    });

    it("бой до TASK-58 без входов: начало — создание битвы, итог — по состоянию", () => {
        expect(BattleHistory.item(row({state: ParticipantStateEnum.Eliminated}), T(500)))
            .toMatchObject({startedAt: T(0), durationSeconds: 100, exitReason: R.Eliminated});
        expect(BattleHistory.item(row({state: ParticipantStateEnum.Left}), T(500)).exitReason).toBe(R.Left);
        expect(BattleHistory.item(row(), T(500)).exitReason).toBe(R.BattleFinished);
    });

    it("детали: начало — первый вход любого участника; лучшие сверху; боты не выделяются", () => {
        const details = BattleHistory.details({
            battleId: "b1", createdAt: T(0), finishedAt: T(100), final: true,
            participants: [
                {profileId: "a", state: ParticipantStateEnum.Eliminated, hitsDealt: 1, hitsTaken: 5, eliminations: 0, entries: [{joinedAt: T(5), leftAt: T(50), exitReason: R.Eliminated}]},
                {profileId: "b", state: ParticipantStateEnum.Active, hitsDealt: 6, hitsTaken: 0, eliminations: 2, entries: [{joinedAt: T(3), leftAt: null, exitReason: null}]},
            ],
        });

        expect(details.startedAt).toEqual(T(3));
        expect(details.participants).toEqual([
            {profileId: "b", hitsDealt: 6, hitsTaken: 0, eliminations: 2, exitReason: R.BattleFinished},
            {profileId: "a", hitsDealt: 1, hitsTaken: 5, eliminations: 0, exitReason: R.Eliminated},
        ]);
    });

    it("статистика: бои, дожил до конца, суммы, лучший бой", () => {
        expect(BattleHistory.stats([
            row({battleId: "b1", eliminations: 1}),
            row({battleId: "b2", state: ParticipantStateEnum.Eliminated, eliminations: 4, hitsDealt: 7, hitsTaken: 5}),
            row({battleId: "b3", state: ParticipantStateEnum.Left, eliminations: 0, hitsDealt: 0, hitsTaken: 0}),
        ])).toEqual({
            battles: 3, survived: 1, eliminations: 5, hitsDealt: 10, hitsTaken: 6, bestEliminations: 4, bestBattleId: "b2",
        });
    });

    it("пустая статистика", () => {
        expect(BattleHistory.stats([])).toEqual({
            battles: 0, survived: 0, eliminations: 0, hitsDealt: 0, hitsTaken: 0, bestEliminations: 0, bestBattleId: "",
        });
    });
});

describe("BattleHistoryUseCase: страницы (TASK-59)", () => {
    const repo = (rows: ParticipationRow[]) => {
        const calls: Array<{limit: number; before: Date | null}> = [];
        const repository = {
            history: async (_p: ProfileId, limit: number, before: Date | null) => {
                calls.push({limit, before});
                return rows.slice(0, limit);
            },
            participations: async () => rows,
            details: async (_id: BattleId) => null,
        } as unknown as BattleRepository;

        return {useCase: new BattleHistoryUseCase(repository), calls};
    };

    it("полная страница — nextBefore = создание последней битвы; неполная — null; лимит по умолчанию 20, не больше 100", async () => {
        const rows = [row({battleId: "b2", battleCreatedAt: T(20)}), row({battleId: "b1", battleCreatedAt: T(10)})];
        const {useCase, calls} = repo(rows);

        expect((await useCase.history(new ProfileId("me"), 2, null, T(500))).nextBefore).toEqual(T(10));
        expect((await useCase.history(new ProfileId("me"), 5, T(30), T(500))).nextBefore).toBeNull();
        await useCase.history(new ProfileId("me"), 0, null);
        await useCase.history(new ProfileId("me"), 1000, null);

        expect(calls.map(c => c.limit)).toEqual([2, 5, 20, 100]);
        expect(calls[1].before).toEqual(T(30));
    });

    it("детали неизвестного боя — null", async () => {
        expect(await repo([]).useCase.details(new BattleId("x"))).toBeNull();
    });
});
