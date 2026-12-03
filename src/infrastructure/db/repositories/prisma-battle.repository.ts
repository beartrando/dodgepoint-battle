import {BattleStatus, ParticipantState, PrismaClient} from "@prisma/client";

import BattleRepository, {BattleSnapshot} from "../../../domain/battle/battle.repository";
import BattleEntity from "../../../domain/battle/battle.entity";
import BattleDbMapper from "../mappers/battle.mapper";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import DomainBattleStatus from "../../../domain/battle/value-objects/battle-status.vo";
import BattleStatusMapper from "../mappers/battle/status.mapper";

const toDbStatuses = (status: DomainBattleStatus): BattleStatus[] =>
    status.overwritableStatuses().map(value => BattleStatusMapper.toPersistence(new DomainBattleStatus(value)));

const FINAL_STATUSES = [BattleStatus.Finished, BattleStatus.Cancelled, BattleStatus.TimeOut];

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
            where: {id: id.value},
            include: INCLUDE,
        });

        return battle ? BattleDbMapper.toDomain(battle) : null;
    }

    async findByIds(
        ids: BattleId[],
    ): Promise<BattleEntity[]> {
        if (ids.length === 0) {
            return [];
        }

        const battles = await this.prisma.battle.findMany({
            where: {id: {in: ids.map((id: BattleId) => id.value)}},
            include: INCLUDE,
        });

        return battles.map(BattleDbMapper.toDomain);
    }

    async findActiveForProfile(
        profileId: ProfileId,
        battleId?: BattleId | null,
    ): Promise<BattleEntity | null> {
        const battle = await this.prisma.battle.findFirst({
            where: {
                ...(battleId ? {id: battleId.value} : {}),
                status: {notIn: FINAL_STATUSES},
                participants: {
                    some: {profileId: profileId.value, state: ParticipantState.Active},
                },
            },
            orderBy: {createdAt: "desc"},
            include: INCLUDE,
        });

        return battle ? BattleDbMapper.toDomain(battle) : null;
    }

    async createIfMissing(
        battle: BattleEntity,
    ): Promise<void> {
        await this.prisma.battle.createMany({
            data: [BattleDbMapper.toPersistence(battle)],
            skipDuplicates: true,
        });
    }

    async saveProperties(
        battle: BattleEntity,
    ): Promise<BattleEntity | null> {
        const battleDb = BattleDbMapper.toPersistence(battle);
        const {id, ...update} = battleDb;

        const result = await this.prisma.$transaction(async tx => {
            // UPDATE ... WHERE status IN (...) берёт блокировку строки и перепроверяет
            // условие — конкурентная запись финального статуса не будет затёрта.
            const {count} = await tx.battle.updateMany({
                where: {id, status: {in: toDbStatuses(battle.status)}},
                data: update,
            });

            if (count) {
                return tx.battle.findUnique({where: {id}, include: INCLUDE});
            }

            if (await tx.battle.findUnique({where: {id}, select: {id: true}})) {
                return null;
            }

            return tx.battle.create({data: battleDb, include: INCLUDE});
        });

        return result ? BattleDbMapper.toDomain(result) : null;
    }

    async saveSnapshot(
        snapshot: BattleSnapshot,
    ): Promise<BattleEntity | null> {
        const id = snapshot.id.value;
        const status = BattleStatusMapper.toPersistence(snapshot.status);
        const participants = BattleDbMapper.participantsToPersistence(snapshot.participants);

        const result = await this.prisma.$transaction(async tx => {
            const {count} = await tx.battle.updateMany({
                where: {id, status: {in: toDbStatuses(snapshot.status)}},
                data: {status},
            });

            if (!count) {
                // Битва уже записана с более важным статусом — или её ещё нет, а состав
                // взять неоткуда (на поле никого: все только приняты): свойства придут позже.
                if (!participants.length || await tx.battle.findUnique({where: {id}, select: {id: true}})) {
                    return null;
                }

                await tx.battle.create({
                    data: {
                        id,
                        status,
                        playerIds: participants.map(p => p.profileId),
                    },
                });
            }

            // Статистика участников заменяется целиком последним состоянием.
            await tx.battleParticipant.deleteMany({where: {battleId: id}});
            await tx.battleParticipant.createMany({
                data: participants.map(participant => ({...participant, battleId: id})),
            });

            return tx.battle.findUnique({where: {id}, include: INCLUDE});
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
                status: {notIn: FINAL_STATUSES},
                updatedAt: {lt: since},
            },
            orderBy: {updatedAt: "asc"},
            include: INCLUDE,
        });

        return battles.map(BattleDbMapper.toDomain);
    }
}

export default PrismaBattleRepository;
