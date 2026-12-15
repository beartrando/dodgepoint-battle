import * as battleProto from "../../../contracts/proto/battle";
import GameEnum from "../../../domain/battle/enums/game.enum";

/** Игра клиента (TASK-60); неизвестное значение — Dodgepoint. */
export const gameFromProto = (game: battleProto.Game | undefined): GameEnum =>
    game === battleProto.Game.GAME_SPIN_SWORD ? GameEnum.SpinSword : GameEnum.Dodgepoint;

export default gameFromProto;
