import * as grpc from "@grpc/grpc-js";
import BattleHandler from "./battle.handler";
import BattleEntity from "../../../domain/battle/battle.entity";
import BattleStatusEnum from "../../../domain/battle/enums/battle-status.enum";
import BattlePlayerIds from "../../../domain/battle/value-objects/battle-player-ids.vo";
import BattleStatus from "../../../domain/battle/value-objects/battle-status.vo";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import type BattleGetUseCase from "../../../application/use-cases/battle/battle-get";
import type BattleGetManyUseCase from "../../../application/use-cases/battle/battle-get-many";
import * as battleProto from "../../../contracts/proto/battle";
import type BattleRepository from "../../../domain/battle/battle.repository";
import type BattleFindActiveUseCase from "../../../application/use-cases/battle/battle-find-active";
import BattleDbMapper from "../../db/mappers/battle.mapper";
import BattleProtoMapper from "../mappers/battle.proto.mapper";
import GameEnum from "../../../domain/battle/enums/game.enum";

function makeBattle(id: string, status: BattleStatusEnum): BattleEntity {
    return BattleEntity.create({
        id: new BattleId(id),
        playerIds: new BattlePlayerIds([new ProfileId("profile-1")]),
        status: BattleStatus.create(status),
    });
}

function buildHandler(battles: BattleEntity[]) {
    const getUseCase = {
        execute: jest.fn().mockResolvedValue(battles[0] ?? null),
    } as unknown as BattleGetUseCase;

    const getManyUseCase = {
        execute: jest.fn().mockResolvedValue(battles),
    } as unknown as BattleGetManyUseCase;

    const repository = {
        findById: jest.fn(async (id: BattleId) => battles.find(b => b.id.equals(id)) ?? null),
    } as unknown as BattleRepository;

    const findActiveUseCase = {
        execute: jest.fn().mockResolvedValue(battles[0] ?? null),
    } as unknown as BattleFindActiveUseCase;

    return {
        handler: new BattleHandler(getUseCase, getManyUseCase, repository, findActiveUseCase),
        getUseCase,
        getManyUseCase,
        findActiveUseCase,
    };
}

describe("BattleHandler.getMany", () => {
    test("возвращает BattlesResponse со списком баттлов", async () => {
        const started = makeBattle("battle-1", BattleStatusEnum.Started);
        const timedOut = makeBattle("battle-2", BattleStatusEnum.TimeOut);

        const {handler} = buildHandler([started, timedOut]);

        const callback = jest.fn();
        const call = {request: {battleIds: ["battle-1", "battle-2"]}} as never;

        await handler.getMany(call, callback);

        expect(callback).toHaveBeenCalledTimes(1);

        const [err, response] = callback.mock.calls[0];

        expect(err).toBeNull();
        expect(response.battles.items).toHaveLength(2);
        expect(response.battles.items[0].id).toBe("battle-1");
        expect(response.battles.items[0].status).toBe(battleProto.BattleStatus.STARTED);
        expect(response.battles.items[1].id).toBe("battle-2");
        expect(response.battles.items[1].status).toBe(battleProto.BattleStatus.TIMEOUT);
    });

    test("пустой список id — пустой ответ", async () => {
        const {handler} = buildHandler([]);

        const callback = jest.fn();
        const call = {request: {battleIds: []}} as never;

        await handler.getMany(call, callback);

        expect(callback).toHaveBeenCalledTimes(1);

        const [err, response] = callback.mock.calls[0];

        expect(err).toBeNull();
        expect(response.battles.items).toEqual([]);
    });
});

describe("BattleHandler.get", () => {
    // контракт метода — BattlesResponse; раньше собирался BattleResponse
    // и клиент получал {}
    test("отвечает BattlesResponse с одним баттлом", async () => {
        const battle = makeBattle("battle-1", BattleStatusEnum.Started);
        const {handler, getUseCase} = buildHandler([battle]);

        const callback = jest.fn();
        const call = {request: {battleId: "battle-1"}} as never;

        await handler.get(call, callback);

        expect(getUseCase.execute).toHaveBeenCalledTimes(1);
        expect(callback).toHaveBeenCalledTimes(1);

        const [err, response] = callback.mock.calls[0];

        expect(err).toBeNull();
        expect(response.battles.items).toHaveLength(1);
        expect(response.battles.items[0].id).toBe("battle-1");
        expect(response.battles.items[0].status).toBe(battleProto.BattleStatus.STARTED);
        expect(response.battle).toBeUndefined();
    });

    test("ошибка поиска уходит клиенту как ошибкой вызова", async () => {
        const {handler, getUseCase} = buildHandler([]);

        (getUseCase.execute as jest.Mock).mockRejectedValueOnce(new Error("Battle does not exist"));

        const callback = jest.fn();
        const call = {request: {battleId: "missing"}} as never;

        await handler.get(call, callback);

        expect(callback).toHaveBeenCalledTimes(1);

        const [err, response] = callback.mock.calls[0];

        expect(err).toMatchObject({code: grpc.status.INTERNAL});
        expect(response).toBeNull();
    });
});

describe("BattleHandler: свойства битвы", () => {
    const withProperties = () => BattleEntity.create({
        id: new BattleId("battle-1"),
        playerIds: new BattlePlayerIds([new ProfileId("p1"), new ProfileId("p2")]),
        status: BattleStatus.create(BattleStatusEnum.Started),
        map: {width: 2000, height: 2000},
        createdAt: new Date("2026-12-03T10:00:00Z"),
    });

    const call = async (method: "getProperties" | "findActiveProperties", handler: BattleHandler, request: object) => {
        const callback = jest.fn();

        await handler[method]({request} as never, callback);

        return callback.mock.calls[0];
    };

    test("getProperties отдаёт свойства битвы", async () => {
        const {handler} = buildHandler([withProperties()]);

        const [err, response] = await call("getProperties", handler, {battleId: "battle-1"});

        expect(err).toBeNull();
        expect(response.properties).toMatchObject({
            id: "battle-1",
            status: battleProto.BattleStatus.STARTED,
            playerIds: ["p1", "p2"],
            map: {width: 2000, height: 2000},
        });
    });

    test("getProperties для неизвестной битвы — пустой ответ, не ошибка", async () => {
        const {handler} = buildHandler([]);

        const [err, response] = await call("getProperties", handler, {battleId: "missing"});

        expect(err).toBeNull();
        expect(response.properties).toBeUndefined();
    });

    test("findActiveProperties ищет по игроку и битве", async () => {
        const {handler, findActiveUseCase} = buildHandler([withProperties()]);

        const [err, response] = await call("findActiveProperties", handler, {profileId: "p1", battleId: "battle-1"});

        expect(err).toBeNull();
        expect(response.properties.id).toBe("battle-1");
        expect(findActiveUseCase.execute).toHaveBeenCalledWith(new ProfileId("p1"), new BattleId("battle-1"), GameEnum.Dodgepoint);

        await call("findActiveProperties", handler, {profileId: "p1", battleId: "", game: battleProto.Game.GAME_SPIN_SWORD});
        expect(findActiveUseCase.execute).toHaveBeenLastCalledWith(new ProfileId("p1"), null, GameEnum.SpinSword);
    });

    test("свойства из Kafka: карта пустая, пока битва не в engine; даты из JSON-строк", () => {
        const fromMatchmaking = BattleProtoMapper.fromProperties({
            id: "battle-1",
            status: battleProto.BattleStatus.MATCHED,
            playerIds: ["p1", "p2"],
            botIds: [],
            createdAt: "2026-12-03T10:00:00.000Z" as never,
        } as battleProto.BattleProperties);

        expect(fromMatchmaking.map).toBeNull();
        expect(fromMatchmaking.createdAt).toEqual(new Date("2026-12-03T10:00:00.000Z"));
        expect(fromMatchmaking.status.value).toBe(BattleStatusEnum.Matched);
        expect(BattleProtoMapper.toProperties(fromMatchmaking).map).toBeUndefined();
    });

    test("bot_ids и active_player_ids проходят из свойств engine в ответ", () => {
        const battle = BattleProtoMapper.fromProperties({
            id: "battle-1",
            status: battleProto.BattleStatus.STARTED,
            playerIds: ["p1", "bot-1", "bot-2"],
            botIds: ["bot-1", "bot-2"],
            activePlayerIds: ["bot-1", "bot-2"],
        } as battleProto.BattleProperties);

        expect(battle.activePlayerIds.map(id => id.value)).toEqual(["bot-1", "bot-2"]);

        const properties = BattleProtoMapper.toProperties(battle);

        expect(properties.botIds).toEqual(["bot-1", "bot-2"]);
        expect(properties.activePlayerIds).toEqual(["bot-1", "bot-2"]);
        expect(properties.playerIds).toEqual(["p1", "bot-1", "bot-2"]);
    });
    test("рейтинг из свойств engine сохраняется и отдаётся (DODGEPOINT-19)", () => {
        const battle = BattleProtoMapper.fromProperties({
            id: "battle-1",
            status: battleProto.BattleStatus.STARTED,
            playerIds: ["p1", "bot-1"],
            rating: [
                {profileId: "p1", hitsDealt: 3, hitsTaken: 1, eliminations: 1},
                {profileId: "bot-1", hitsDealt: 1, hitsTaken: 3, eliminations: 0},
            ],
        } as unknown as battleProto.BattleProperties);

        // TASK-58: счётчики хранятся в участниках; рейтинг — участники в бою.
        const counters = BattleDbMapper.countersToPersistence(battle);
        const restored = BattleDbMapper.toDomain({
            ...BattleDbMapper.toPersistence(battle),
            updatedAt: new Date(),
            participants: [
                ...counters.map(row => ({...row, battleId: "battle-1", state: "Active", lives: 3, isBot: false})),
                {battleId: "battle-1", profileId: "gone", state: "Left", lives: 0, isBot: false, hitsDealt: 9, hitsTaken: 9, eliminations: 9},
            ],
        } as never);

        expect(BattleProtoMapper.toProperties(restored).rating).toEqual([
            {profileId: "p1", hitsDealt: 3, hitsTaken: 1, eliminations: 1},
            {profileId: "bot-1", hitsDealt: 1, hitsTaken: 3, eliminations: 0},
        ]);
    });
});
