import * as battleProto from "../../../contracts/proto/battle";
import UseCaseInterface from "../interfaces/use-case.interface";
import logger from "@shared/logger";
import BattleTerminateUseCase from "../../../application/use-cases/battle/battle-terminate";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";

export class BattleTerminatedConsumer implements UseCaseInterface<{battleId: string}> {
    constructor(
        private readonly terminateUseCase: BattleTerminateUseCase,
    ) {
    }

    async execute(topic: string, partition: number, messages: {battleId: string}[]): Promise<void> {
        // по порядку: ошибка одного сообщения логируется и не мешает остальным
        for (const message of messages) {
            await this.handle(message);
        }
    }

    private async handle(message: {battleId: string}): Promise<void> {
        // logger.log(message);
        try {
            await this.terminateUseCase.execute(new BattleId(message.battleId));
        } catch (error) {
            logger.error(`[Kafka] Failed to process message`, {
                rawValue: message.battleId,
                error,
            });
        }
    }

}

export default BattleTerminatedConsumer;
