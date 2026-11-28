import {BattleStatus, PrismaClient} from "@prisma/client";

import BattleRepository from "../../../domain/battle/battle.repository";
import BattleEntity from "../../../domain/battle/battle.entity";
import BattleDbMapper from "../mappers/battle.mapper";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import DomainBattleStatus from "../../../domain/battle/value-objects/battle-status.vo";
import BattleStatusMapper from "../mappers/battle/status.mapper";

const toDbStatuses = (status: DomainBattleStatus): BattleStatus[] =>
    status.overwritableStatuses().map(value => BattleStatusMapper.toPersistence(new DomainBattleStatus(value)));

const INCLUDE = {participants: true} as const;

export class PrismaBattleRepository implements BattleRepository {

    constructor(
        private readonly prisma: PrismaClient,
    ) {
    }

    async findById(
        id: BattleId,
    ): Promise<BattleEntity | null> {

        const battle = await this.prisma.battle.findUnique({
            where: {
                id: id.value,
            },
            include: INCLUDE,
        });

        if (!battle) {
            return null;
        }

        return BattleDbMapper.toDomain(battle);
    }

    async findByIds(
        ids: BattleId[],
    ): Promise<BattleEntity[]> {
        if (ids.length === 0) {
            return [];
        }

        const battles = await this.prisma.battle.findMany({
            where: {
                id: {
                    in: ids.map((id: BattleId) => id.value),
                },
            },
            include: INCLUDE,
        });

        return battles.map(BattleDbMapper.toDomain);
    }

    async save(
        battle: BattleEntity,
    ): Promise<BattleEntity> {

        const battleDb = BattleDbMapper.toPersistence(battle);
        const participants = BattleDbMapper.participantsToPersistence(battle);
        const {
            id,
            createdAt,
            ...update
        } = battleDb;

        // Статистика участников заменяется целиком последним состоянием.
        const result = await this.prisma.battle.upsert({
            where: {
                id: battleDb.id,
            },
            create: {
                ...battleDb,
                participants: {create: participants},
            },
            update: {
                ...update,
                participants: {
                    deleteMany: {},
                    create: participants,
                },
            },
            include: INCLUDE,
        });

        return BattleDbMapper.toDomain(result);
    }

    async saveByStatusPriority(
        battle: BattleEntity,
    ): Promise<BattleEntity | null> {
        const battleDb = BattleDbMapper.toPersistence(battle);
        const participants = BattleDbMapper.participantsToPersistence(battle);
        const {
            id,
            createdAt,
            ...update
        } = battleDb;

        const result = await this.prisma.$transaction(async tx => {
            // UPDATE ... WHERE status IN (...) берёт блокировку строки и перепроверяет
            // условие — конкурентная запись финального статуса не будет затёрта.
            const {count} = await tx.battle.updateMany({
                where: {id, status: {in: toDbStatuses(battle.status)}},
                data: update,
            });

            if (count) {
                await tx.battleParticipant.deleteMany({where: {battleId: id}});
                await tx.battleParticipant.createMany({
                    data: participants.map(participant => ({...participant, battleId: id})),
                });

                return tx.battle.findUnique({where: {id}, include: INCLUDE});
            }

            if (await tx.battle.findUnique({where: {id}, select: {id: true}})) {
                return null;
            }

            return tx.battle.create({
                data: {...battleDb, participants: {create: participants}},
                include: INCLUDE,
            });
        });

        return result ? BattleDbMapper.toDomain(result) : null;
    }

    async changeStatusByPriority(
        id: BattleId,
        status: DomainBattleStatus,
        now: Date,
    ): Promise<BattleEntity | null> {
        const result = await this.prisma.$transaction(async tx => {
            const {count} = await tx.battle.updateMany({
                where: {id: id.value, status: {in: toDbStatuses(status)}},
                data: {status: BattleStatusMapper.toPersistence(status)},
            });

            if (!count) {
                return null;
            }

            await tx.battle.updateMany({
                where: {id: id.value, finishedAt: null},
                data: {finishedAt: now},
            });

            return tx.battle.findUnique({where: {id: id.value}, include: INCLUDE});
        });

        return result ? BattleDbMapper.toDomain(result) : null;
    }

    async findStale(
        since: Date,
    ): Promise<BattleEntity[]> {
        const battles = await this.prisma.battle.findMany({
            where: {
                status: {
                    notIn: [
                        BattleStatus.Finished,
                        BattleStatus.Cancelled,
                        BattleStatus.TimeOut,
                    ],
                },
                updatedAt: {
                    lt: since,
                },
            },
            orderBy: {
                updatedAt: "asc",
            },
            include: INCLUDE,
        });

        return battles.map(BattleDbMapper.toDomain);
    }

    async findCreatedByProfileId(
        profileId: ProfileId,
    ): Promise<Set<BattleEntity> | null> {

        const battles = await this.prisma.battle.findMany({
            where: {
                playerIds: {
                    has: profileId.value,
                },
                status: {
                    in: [
                        BattleStatus.Created,
                    ],
                },
            },
            include: INCLUDE,
        });

        if (battles.length === 0) {
            return null;
        }

        return new Set(
            battles.map(BattleDbMapper.toDomain),
        );
    }


    async join(profileId: ProfileId, battleId: BattleId): Promise<BattleEntity | null> {

        const updated = await this.prisma.battle.updateMany({
            where: {
                id: battleId.value,
                status: BattleStatus.Created,
            },
            data: {
                playerIds: {
                    push: profileId.value,
                },
                status: BattleStatus.Matched,
            },
        });

        if (updated.count === 0) {
            return null;
        }

        const battle = await this.prisma.battle.findUnique({
            where: {
                id: battleId.value,
            },
            include: INCLUDE,
        });

        if (!battle) {
            throw new Error("Battle disappeared after successful update.");
        }

        return BattleDbMapper.toDomain(battle);
    }


    async findCreatedByProfile(battleId: BattleId, profileId: ProfileId): Promise<BattleEntity | null> {

        const battle = await this.prisma.battle.findFirst({
            where: {
                status: BattleStatus.Created,
                playerIds: {
                    has: profileId.value,
                },
            },
            include: INCLUDE,
        });

        if (!battle) {
            return null;
        }

        return BattleDbMapper.toDomain(battle);
    }

    async findCreatedForProfile(profileId: ProfileId): Promise<BattleEntity | null> {

        const battle = await this.prisma.battle.findFirst({
            where: {
                status: BattleStatus.Created,
                NOT: {
                    playerIds: {
                        has: profileId.value,
                    },
                },
            },
            include: INCLUDE,
        });

        if (!battle) {
            return null;
        }

        return BattleDbMapper.toDomain(battle);
    }
}

export default PrismaBattleRepository;
