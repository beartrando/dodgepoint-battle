import * as grpc from '@grpc/grpc-js';
import * as battleProto from '../../../contracts/proto/battle';
import logger from "@shared/logger";
import BattleGetUseCase from "../../../application/use-cases/battle/battle-get";
import callbackError from "./callback.error";
import BattleProtoMapper from "../mappers/battle.proto.mapper";
import BattleGetManyUseCase from "../../../application/use-cases/battle/battle-get-many";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import BattleRepository from "../../../domain/battle/battle.repository";
import BattleFindActiveUseCase from "../../../application/use-cases/battle/battle-find-active";
import BattleHistoryUseCase from "../../../application/use-cases/battle/battle-history";
import HistoryProtoMapper from "../mappers/battle/history.proto.mapper";
import gameFromProto from "../mappers/game.proto.mapper";


export class BattleHandler {
    constructor(
        private readonly getUseCase: BattleGetUseCase,
        private readonly getManyUseCase: BattleGetManyUseCase,
        private readonly battleRepository: BattleRepository,
        private readonly findActiveUseCase: BattleFindActiveUseCase,
        private readonly historyUseCase?: BattleHistoryUseCase,
    ) {
    }

    /** История боёв игрока (TASK-59). */
    async history(
        call: grpc.ServerUnaryCall<battleProto.BattleHistoryRequest, battleProto.BattleHistoryResponse>,
        callback: grpc.sendUnaryData<battleProto.BattleHistoryResponse>
    ) {
        try {
            const {profileId, limit, before, game} = call.request;
            const page = profileId && this.historyUseCase
                ? await this.historyUseCase.history(new ProfileId(profileId), limit ?? 0, before ? new Date(before) : null, new Date(), gameFromProto(game))
                : {items: [], nextBefore: null};

            callback(null, battleProto.BattleHistoryResponse.create({history: HistoryProtoMapper.history(page.items, page.nextBefore)}));
        } catch (err: any) {
            logger.log(err);
            callbackError(callback, err);
        }
    }

    /** Участники боя со счётчиками и причиной выхода (TASK-59); бой неизвестен — пусто. */
    async details(
        call: grpc.ServerUnaryCall<battleProto.BattleIdRequest, battleProto.BattleDetailsResponse>,
        callback: grpc.sendUnaryData<battleProto.BattleDetailsResponse>
    ) {
        try {
            const {battleId} = call.request;
            const details = battleId && this.historyUseCase ? await this.historyUseCase.details(new BattleId(battleId)) : null;

            callback(null, battleProto.BattleDetailsResponse.create({
                details: details ? HistoryProtoMapper.details(details) : undefined,
            }));
        } catch (err: any) {
            logger.log(err);
            callbackError(callback, err);
        }
    }

    /** Статистика игрока (TASK-59). */
    async stats(
        call: grpc.ServerUnaryCall<battleProto.BattleStatsRequest, battleProto.BattleStatsResponse>,
        callback: grpc.sendUnaryData<battleProto.BattleStatsResponse>
    ) {
        try {
            const {profileId, game} = call.request;
            const stats = profileId && this.historyUseCase ? await this.historyUseCase.stats(new ProfileId(profileId), gameFromProto(game)) : null;

            callback(null, battleProto.BattleStatsResponse.create({stats: stats ? HistoryProtoMapper.stats(stats) : battleProto.BattleStats.create()}));
        } catch (err: any) {
            logger.log(err);
            callbackError(callback, err);
        }
    }

    /** Свойства битвы; битва неизвестна — пустой ответ. */
    async getProperties(
        call: grpc.ServerUnaryCall<battleProto.BattleIdRequest, battleProto.BattlePropertiesResponse>,
        callback: grpc.sendUnaryData<battleProto.BattlePropertiesResponse>
    ) {
        try {
            const {battleId} = call.request;
            const battle = battleId ? await this.battleRepository.findById(new BattleId(battleId)) : null;

            callback(null, battleProto.BattlePropertiesResponse.create({
                properties: battle ? BattleProtoMapper.toProperties(battle) : undefined,
            }));
        } catch (err: any) {
            logger.log(err);
            callbackError(callback, err);
        }
    }

    /** Свойства идущей битвы, в которой игрок активен; такой нет — пустой ответ. */
    async findActiveProperties(
        call: grpc.ServerUnaryCall<battleProto.BattleFindActiveRequest, battleProto.BattlePropertiesResponse>,
        callback: grpc.sendUnaryData<battleProto.BattlePropertiesResponse>
    ) {
        try {
            const {profileId, battleId, game} = call.request;
            const battle = profileId
                ? await this.findActiveUseCase.execute(new ProfileId(profileId), battleId ? new BattleId(battleId) : null, gameFromProto(game))
                : null;

            callback(null, battleProto.BattlePropertiesResponse.create({
                properties: battle ? BattleProtoMapper.toProperties(battle) : undefined,
            }));
        } catch (err: any) {
            logger.log(err);
            callbackError(callback, err);
        }
    }

    async getMany(
        call: grpc.ServerUnaryCall<battleProto.BattleIdsRequest, battleProto.BattlesResponse>,
        callback: grpc.sendUnaryData<battleProto.BattlesResponse>
    ) {
        try {
            const {battleIds} = call.request;

            const battles = await this.getManyUseCase.execute(
                (battleIds ?? []).map((battleId) => new BattleId(battleId)),
            );

            const result = battleProto.BattlesResponse.create({
                battles: battleProto.BattleList.create({
                    items: battles.map((battle) => BattleProtoMapper.toProto(battle)),
                }),
            });

            callback(null, result);

        } catch (err: any) {
            logger.log(err);
            callbackError(callback, err);
        }
    }

    async get(
        call: grpc.ServerUnaryCall<battleProto.BattleIdRequest, battleProto.BattlesResponse>,
        callback: grpc.sendUnaryData<battleProto.BattlesResponse>
    ) {
        try {
            const {battleId} = call.request;
            // logger.log('getBattleById ' + battleId);

            const battle = await this.getUseCase.execute(new BattleId(battleId));

            // контракт метода — BattlesResponse (стримминг читает `battles.items`)
            const result = battleProto.BattlesResponse.create({
                battles: battleProto.BattleList.create({
                    items: [BattleProtoMapper.toProto(battle)],
                }),
            });

            callback(null, result);

        } catch (err: any) {
            logger.log(err);
            callbackError(callback, err);
        }
    }
}

export default BattleHandler;
