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


export class BattleHandler {
    constructor(
        private readonly getUseCase: BattleGetUseCase,
        private readonly getManyUseCase: BattleGetManyUseCase,
        private readonly battleRepository: BattleRepository,
        private readonly findActiveUseCase: BattleFindActiveUseCase,
    ) {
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
            const {profileId, battleId} = call.request;
            const battle = profileId
                ? await this.findActiveUseCase.execute(new ProfileId(profileId), battleId ? new BattleId(battleId) : null)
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
