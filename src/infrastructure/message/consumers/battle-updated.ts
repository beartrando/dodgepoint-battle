import * as battleProto from "../../../contracts/proto/battle";
import BattleUpdateUseCase from "../../../application/use-cases/battle/battle-update";
import UseCaseInterface from "../interfaces/use-case.interface";
import BattleProtoMapper from "../../grpc/mappers/battle.proto.mapper";
import logger from "@shared/logger";

/** engine.battle_updated: снимок битвы — статус и статистика участников. */
export class BattleUpdatedConsumer implements UseCaseInterface<battleProto.BattleObject> {
    constructor(
        private readonly updateUseCase: BattleUpdateUseCase,
    ) {
    }

    async execute(topic: string, partition: number, message: battleProto.BattleObject): Promise<void> {
        try {
            if (!message.id) {
                return;
            }
            await this.updateUseCase.execute(BattleProtoMapper.toSnapshot(message));
        } catch (error) {
            logger.error(`[Kafka] Failed to process message`, {
                rawValue: message.id,
                error,
            });
        }
    }
}

export default BattleUpdatedConsumer;
