/** Почему участник не в бою (TASK-58). Значения совпадают с enum в БД. */
export enum ParticipantExitReasonEnum {
    /** Выбыл, потеряв все жизни. */
    Eliminated = "Eliminated",
    /** Вышел сам. */
    Left = "Left",
    /** Связь не вернулась за disconnect timeout. */
    Disconnected = "Disconnected",
    /** Не управлял дольше idle timeout. */
    Idle = "Idle",
    /** Принят, но не подключился за start timeout. */
    NotStarted = "NotStarted",
    /** Бой закончился (завершён, отменён, истёк), участник был в бою. */
    BattleFinished = "BattleFinished",
}

export default ParticipantExitReasonEnum;
