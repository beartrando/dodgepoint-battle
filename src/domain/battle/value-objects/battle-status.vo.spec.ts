import BattleStatus from "./battle-status.vo";
import BattleStatusEnum from "../enums/battle-status.enum";

const {Created, Matched, Started, Finished, Cancelled, TimeOut} = BattleStatusEnum;

const canOverwrite = (incoming: BattleStatusEnum, stored: BattleStatusEnum): boolean =>
    BattleStatus.create(incoming).overwritableStatuses().includes(stored);

describe("BattleStatus: приоритет при записи", () => {
    it("FINISHED перезаписывает любой статус, в том числе CANCELLED и TIMEOUT", () => {
        for (const stored of [Created, Matched, Started, Finished, Cancelled, TimeOut]) {
            expect(canOverwrite(Finished, stored)).toBe(true);
        }
    });

    it("CANCELLED и TIMEOUT не перезаписывают FINISHED", () => {
        expect(canOverwrite(Cancelled, Finished)).toBe(false);
        expect(canOverwrite(TimeOut, Finished)).toBe(false);
    });

    it("CANCELLED и TIMEOUT перезаписывают нефинальные статусы и друг друга", () => {
        expect(canOverwrite(Cancelled, Started)).toBe(true);
        expect(canOverwrite(TimeOut, Started)).toBe(true);
        expect(canOverwrite(Cancelled, TimeOut)).toBe(true);
    });

    it("нефинальный статус не оживляет завершённую битву", () => {
        for (const stored of [Finished, Cancelled, TimeOut]) {
            expect(canOverwrite(Started, stored)).toBe(false);
        }
        expect(canOverwrite(Started, Matched)).toBe(true);
    });
});
