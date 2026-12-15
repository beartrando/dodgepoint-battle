import {BattleStatus, ParticipantExitReason, ParticipantState, Prisma, PrismaClient} from "@prisma/client";

import BattleRepository, {BattleSnapshot} from "../../../domain/battle/battle.repository";
import BattleEntity from "../../../domain/battle/battle.entity";
import BattleDbMapper from "../mappers/battle.mapper";
import BattleId from "../../../domain/battle/value-objects/battle-id.vo";
import ProfileId from "../../../domain/profile/value-objects/profile-id.vo";
import DomainBattleStatus from "../../../domain/battle/value-objects/battle-status.vo";
import BattleStatusMapper from "../mappers/battle/status.mapper";
import ParticipantStateMapper from "../mappers/battle/participant-state.mapper";
import {BattleDetailsRow, EntryRow, ParticipationRow} from "../../../domain/battle/history";
import ParticipantEntries from "../../../domain/battle/services/participant-entries";
import ParticipantExitReasonEnum from "../../../domain/battle/enums/participant-exit-reason.enum";
import GameEnum from "../../../domain/battle/enums/game.enum";

type Tx = Prisma.TransactionClient;

const toDbStatuses = (status: DomainBattleStatus): BattleStatus[] =>
    status.overwritableStatuses().map(value => BattleStatusMapper.toPersistence(new DomainBattleStatus(value)));

const FINAL_STATUSES: BattleStatus[] = [BattleStatus.Finished, BattleStatus.Cancelled, BattleStatus.TimeOut];

const INCLUDE = {participants: true} as const;

const toEntryRow = (entry: {joinedAt: Date; leftAt: Date | null; exitReason: ParticipantExitReason | null}): EntryRow => ({
    joinedAt: entry.joinedAt,
    leftAt: entry.leftAt,
    exitReason: entry.exitReason as unknown as ParticipantExitReasonEnum | null,
});

/** Значения доменного enum совпадают с enum в БД. */
const toDbReason = (reason: ParticipantExitReasonEnum): ParticipantExitReason => reason as unknown as ParticipantExitReason;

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
        game: GameEnum = GameEnum.Dodgepoint,
    ): Promise<BattleEntity | null> {
        const battle = await this.prisma.battle.findFirst({
            where: {
                ...(battleId ? {id: battleId.value} : {}),
                game,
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
        training: boolean = false,
        game: GameEnum = GameEnum.Dodgepoint,
    ): Promise<void> {
        await this.prisma.battle.createMany({
            data: [{...BattleDbMapper.toPersistence(battle), training, game}],
            skipDuplicates: true,
        });

        if (training) {
            await this.prisma.battle.updateMany({where: {id: battle.id.value, training: false}, data: {training: true}});
        }

        // Битву могли создать свойства engine раньше matchmaking.matched — игра по умолчанию.
        if (game !== GameEnum.Dodgepoint) {
            await this.prisma.battle.updateMany({where: {id: battle.id.value, game: {not: game}}, data: {game}});
        }
    }

    async history(profileId: ProfileId, limit: number, before: Date | null, game: GameEnum = GameEnum.Dodgepoint): Promise<ParticipationRow[]> {
        return this.participationRows(profileId, {take: limit, before}, game);
    }

    async participations(profileId: ProfileId, game: GameEnum = GameEnum.Dodgepoint): Promise<ParticipationRow[]> {
        return this.participationRows(profileId, {take: undefined, before: null}, game);
    }

    async details(id: BattleId): Promise<BattleDetailsRow | null> {
        const battle = await this.prisma.battle.findUnique({
            where: {id: id.value},
            include: {participants: true, entries: {orderBy: {joinedAt: "asc"}}},
        });

        if (!battle) {
            return null;
        }

        return {
            battleId: battle.id,
            createdAt: battle.createdAt,
            finishedAt: battle.finishedAt,
            final: FINAL_STATUSES.includes(battle.status),
            participants: battle.participants.map(p => ({
                profileId: p.profileId,
                state: ParticipantStateMapper.toDomain(p.state),
                hitsDealt: p.hitsDealt,
                hitsTaken: p.hitsTaken,
                eliminations: p.eliminations,
                entries: battle.entries.filter(e => e.profileId === p.profileId).map(toEntryRow),
            })),
        };
    }

    /** Участия игрока в боях игры game без тренировок, новые сначала (по созданию битвы). */
    private async participationRows(
        profileId: ProfileId,
        page: {take: number | undefined; before: Date | null},
        game: GameEnum,
    ): Promise<ParticipationRow[]> {
        const rows = await this.prisma.battleParticipant.findMany({
            where: {
                profileId: profileId.value,
                battle: {training: false, game, ...(page.before ? {createdAt: {lt: page.before}} : {})},
            },
            orderBy: {battle: {createdAt: "desc"}},
            take: page.take,
            include: {
                battle: {
                    select: {
                        createdAt: true,
                        finishedAt: true,
                        status: true,
                        _count: {select: {participants: true}},
                        entries: {where: {profileId: profileId.value}, orderBy: {joinedAt: "asc"}},
                    },
                },
            },
        });

        return rows.map(row => ({
            battleId: row.battleId,
            profileId: row.profileId,
            state: ParticipantStateMapper.toDomain(row.state),
            hitsDealt: row.hitsDealt,
            hitsTaken: row.hitsTaken,
            eliminations: row.eliminations,
            battleCreatedAt: row.battle.createdAt,
            battleFinishedAt: row.battle.finishedAt,
            battleFinal: FINAL_STATUSES.includes(row.battle.status),
            participantsCount: row.battle._count.participants,
            entries: row.battle.entries.map(toEntryRow),
        }));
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

            if (!count) {
                if (await tx.battle.findUnique({where: {id}, select: {id: true}})) {
                    return null;
                }

                await tx.battle.create({data: battleDb});
            }

            await this.saveCounters(tx, id, BattleDbMapper.countersToPersistence(battle), battleDb.botIds);

            return tx.battle.findUnique({where: {id}, include: INCLUDE});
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

            const botIds = (await tx.battle.findUnique({where: {id}, select: {botIds: true}}))?.botIds ?? [];

            // Состояние участников — последнее; счётчики (из свойств) не трогаются.
            for (const participant of participants) {
                await tx.battleParticipant.upsert({
                    where: {battleId_profileId: {battleId: id, profileId: participant.profileId}},
                    update: {state: participant.state, lives: participant.lives},
                    create: {...participant, battleId: id, isBot: botIds.includes(participant.profileId)},
                });
            }

            await this.saveEntries(tx, id, snapshot, botIds, new Date());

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

            if (status.isFinal()) {
                await tx.battleParticipantEntry.updateMany({
                    where: {battleId: id.value, leftAt: null},
                    data: {leftAt: now, exitReason: ParticipantExitReason.BattleFinished},
                });
            }

            return tx.battle.findUnique({where: {id: id.value}, include: INCLUDE});
        });

        return result ? BattleDbMapper.toDomain(result) : null;
    }

    /**
     * Счётчики участников из рейтинга свойств (TASK-58). Участника ещё нет — создаётся
     * в бою (снимок уточнит состояние). Признак бота — по составу битвы.
     */
    private async saveCounters(
        tx: Tx,
        battleId: string,
        counters: ReturnType<typeof BattleDbMapper.countersToPersistence>,
        botIds: string[],
    ): Promise<void> {
        for (const row of counters) {
            const {profileId, ...values} = row;

            await tx.battleParticipant.upsert({
                where: {battleId_profileId: {battleId, profileId}},
                update: values,
                create: {...row, battleId, state: ParticipantState.Active, lives: 0, isBot: botIds.includes(profileId)},
            });
        }

        if (botIds.length) {
            await tx.battleParticipant.updateMany({where: {battleId, profileId: {in: botIds}, isBot: false}, data: {isBot: true}});
            await tx.battleParticipantEntry.updateMany({where: {battleId, profileId: {in: botIds}, isBot: false}, data: {isBot: true}});
        }
    }

    /** Входы участников по снимку (TASK-58, ParticipantEntries). */
    private async saveEntries(tx: Tx, battleId: string, snapshot: BattleSnapshot, botIds: string[], now: Date): Promise<void> {
        const entries = await tx.battleParticipantEntry.findMany({
            where: {battleId},
            select: {id: true, profileId: true, leftAt: true},
        });
        const changes = ParticipantEntries.plan(
            snapshot.participants.map(p => ({profileId: p.profileId.value, exitReason: p.exitReason})),
            entries.filter(e => e.leftAt === null).map(e => ({id: e.id, profileId: e.profileId})),
            new Set(entries.map(e => e.profileId)),
            now,
            snapshot.status.isFinal(),
        );

        if (changes.open.length) {
            await tx.battleParticipantEntry.createMany({
                data: changes.open.map(entry => ({
                    battleId,
                    profileId: entry.profileId,
                    isBot: botIds.includes(entry.profileId),
                    joinedAt: entry.joinedAt,
                    leftAt: entry.leftAt,
                    exitReason: entry.exitReason ? toDbReason(entry.exitReason) : null,
                })),
            });
        }

        for (const entry of changes.close) {
            await tx.battleParticipantEntry.update({
                where: {id: entry.id},
                data: {leftAt: entry.leftAt, exitReason: toDbReason(entry.exitReason)},
            });
        }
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
