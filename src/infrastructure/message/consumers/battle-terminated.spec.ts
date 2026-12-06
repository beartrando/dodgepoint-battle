import BattleTerminatedConsumer from "./battle-terminated";
import BattleTerminateUseCase from "../../../application/use-cases/battle/battle-terminate";

jest.mock("@shared/logger", () => ({
    __esModule: true,
    default: {log: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn()},
}));

const ID1 = "11111111-1111-4111-8111-111111111111";
const ID2 = "22222222-2222-4222-8222-222222222222";
const ID3 = "33333333-3333-4333-8333-333333333333";

describe("BattleTerminatedConsumer: пачка Kafka", () => {
    it("обрабатывает сообщения по порядку; ошибка одного не мешает остальным", async () => {
        const execute = jest.fn()
            .mockResolvedValueOnce(undefined)
            .mockRejectedValueOnce(new Error("db down"))
            .mockResolvedValueOnce(undefined);
        const consumer = new BattleTerminatedConsumer({execute} as unknown as BattleTerminateUseCase);

        await consumer.execute("engine.battle_terminated", 0, [{battleId: ID1}, {battleId: ID2}, {battleId: ID3}]);

        expect(execute.mock.calls.map(c => c[0].value)).toEqual([ID1, ID2, ID3]);
    });
});
