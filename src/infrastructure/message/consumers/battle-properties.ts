import * as battleProto from "../../../contracts/proto/battle";
import UseCaseInterface from "../interfaces/use-case.interface";
import BattleProtoMapper from "../../grpc/mappers/battle.proto.mapper";
import BattlePropertiesUpdateUseCase from "../../../application/use-cases/battle/battle-properties-update";
import logger from "@shared/logger";

/** engine.battle_properties: свойства идущей битвы (раз в секунду и при завершении). */
export class BattlePropertiesConsumer implements UseCaseInterface<battleProto.BattleProperties> {
    constructor(
        private readonly propertiesUseCase: BattlePropertiesUpdateUseCase,
    ) {
    }

    async execute(topic: string, partition: number, messages: battleProto.BattleProperties[]): Promise<void> {
        // по порядку: ошибка одного сообщения логируется и не мешает остальным
        for (const message of messages) {
            await this.handle(message);
        }
    }

    private async handle(message: battleProto.BattleProperties): Promise<void> {
        try {
            if (!message.id || !message.playerIds?.length) {
                return;
            }
            await this.propertiesUseCase.execute(BattleProtoMapper.fromProperties(message));
        } catch (error) {
            logger.error(`[Kafka] Failed to process message`, {
                rawValue: message.id,
                error,
            });
        }
    }
}

export default BattlePropertiesConsumer;
