import ParticipantEntries from "./participant-entries";
import ParticipantExitReasonEnum from "../enums/participant-exit-reason.enum";

/** История входов участника (TASK-58). */

const NOW = new Date("2026-01-01T00:00:00.000Z");
const R = ParticipantExitReasonEnum;

describe("ParticipantEntries.plan (TASK-58)", () => {
    it("в бою без открытого входа — вход открывается; с открытым — ничего", () => {
        const changes = ParticipantEntries.plan(
            [{profileId: "a", exitReason: null}, {profileId: "b", exitReason: null}],
            [{id: "e-b", profileId: "b"}],
            new Set(["b"]),
            NOW,
            false,
        );

        expect(changes).toEqual({open: [{profileId: "a", joinedAt: NOW, leftAt: null, exitReason: null}], close: []});
    });

    it("вышел, выбыл, отключился — открытый вход закрывается с причиной", () => {
        const changes = ParticipantEntries.plan(
            [
                {profileId: "a", exitReason: R.Left},
                {profileId: "b", exitReason: R.Eliminated},
                {profileId: "c", exitReason: R.Disconnected},
            ],
            [{id: "1", profileId: "a"}, {id: "2", profileId: "b"}, {id: "3", profileId: "c"}],
            new Set(["a", "b", "c"]),
            NOW,
            false,
        );

        expect(changes.open).toEqual([]);
        expect(changes.close).toEqual([
            {id: "1", leftAt: NOW, exitReason: R.Left},
            {id: "2", leftAt: NOW, exitReason: R.Eliminated},
            {id: "3", leftAt: NOW, exitReason: R.Disconnected},
        ]);
    });

    it("уже закрытый вход повторно не закрывается; повторный вход — новая строка", () => {
        const left = ParticipantEntries.plan([{profileId: "a", exitReason: R.Left}], [], new Set(["a"]), NOW, false);
        const back = ParticipantEntries.plan([{profileId: "a", exitReason: null}], [], new Set(["a"]), NOW, false);

        expect(left).toEqual({open: [], close: []});
        expect(back.open).toEqual([{profileId: "a", joinedAt: NOW, leftAt: null, exitReason: null}]);
    });

    it("принят, но не подключился — сразу закрытая строка, один раз", () => {
        const first = ParticipantEntries.plan([{profileId: "a", exitReason: R.NotStarted}], [], new Set(), NOW, false);
        const again = ParticipantEntries.plan([{profileId: "a", exitReason: R.NotStarted}], [], new Set(["a"]), NOW, false);

        expect(first.open).toEqual([{profileId: "a", joinedAt: NOW, leftAt: NOW, exitReason: R.NotStarted}]);
        expect(again.open).toEqual([]);
    });

    it("битва закрыта — открытые входы закрываются «бой закончился», в том числе пропавших из снимка", () => {
        const changes = ParticipantEntries.plan(
            [{profileId: "a", exitReason: null}, {profileId: "b", exitReason: R.Eliminated}],
            [{id: "1", profileId: "a"}, {id: "2", profileId: "b"}, {id: "3", profileId: "gone"}],
            new Set(["a", "b", "gone"]),
            NOW,
            true,
        );

        expect(changes.close).toEqual([
            {id: "1", leftAt: NOW, exitReason: R.BattleFinished},
            {id: "2", leftAt: NOW, exitReason: R.Eliminated},
            {id: "3", leftAt: NOW, exitReason: R.BattleFinished},
        ]);
    });
});
