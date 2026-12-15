import * as matchmakingProto from "../../../contracts/proto/matchmaking";
import UseCaseInterface from "../interfaces/use-case.interface";
import BattleProtoMapper from "../../grpc/mappers/battle.proto.mapper";
import BattlePropertiesUpdateUseCase from "../../../application/use-cases/battle/battle-properties-update";
import logger from "@shared/logger";
import gameFromProto from "../../grpc/mappers/game.proto.mapper";

/**
 * matchmaking.matched: битва ушла в engine — свойства, рождённые в matchmaking,
 * записываются тогда же, когда их получает engine (если битвы ещё нет).
 */
export class MatchmakingMatchedConsumer implements UseCaseInterface<matchmakingProto.BattleMatched> {
    constructor(
        private readonly propertiesUseCase: BattlePropertiesUpdateUseCase,
    ) {
    }

    async execute(topic: string, partition: number, messages: matchmakingProto.BattleMatched[]): Promise<void> {
        // по порядку: ошибка одного сообщения логируется и не мешает остальным
        for (const message of messages) {
            await this.handle(message);
        }
    }

    private async handle(message: matchmakingProto.BattleMatched): Promise<void> {
        try {
            if (!message.battle?.id || !message.battle.playerIds?.length) {
                return;
            }
            await this.propertiesUseCase.matched(BattleProtoMapper.fromProperties(message.battle), message.training === true, gameFromProto(message.game));
        } catch (error) {
            logger.error(`[Kafka] Failed to process message`, {
                rawValue: message.battle?.id,
                error,
            });
        }
    }
}

export default MatchmakingMatchedConsumer;
