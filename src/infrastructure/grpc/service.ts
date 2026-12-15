import GrpcServer from "@shared/grpc-server";
import * as healthProto from '../../contracts/proto/common/health';
import * as battleProto from '../../contracts/proto/battle';
import BattleHandler from "./handlers/battle.handler";
import HealthHandler from "./handlers/health.handler";

export class GrpcService extends GrpcServer {
    constructor(
        port: number,
        battleHandler: BattleHandler,
        healthHandler: HealthHandler,
    ) {
        super({port});

        this.register(battleProto.BattleService, {
            get: battleHandler.get.bind(battleHandler),
            getMany: battleHandler.getMany.bind(battleHandler),
            getProperties: battleHandler.getProperties.bind(battleHandler),
            findActiveProperties: battleHandler.findActiveProperties.bind(battleHandler),
            history: battleHandler.history.bind(battleHandler),
            details: battleHandler.details.bind(battleHandler),
            stats: battleHandler.stats.bind(battleHandler),
        });

        this.register(healthProto.HealthService, {
            check: healthHandler.check.bind(healthHandler),
            status: healthHandler.status.bind(healthHandler),
            livez: healthHandler.livez.bind(healthHandler),
            readyz: healthHandler.readyz.bind(healthHandler),
        });
    }
}

export default GrpcService;
