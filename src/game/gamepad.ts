// Soporte de control (gamepad) vía la Gamepad API estándar del navegador.
// Mapeo "standard" (Xbox / PlayStation / genéricos compatibles):
//   Cruceta o stick izquierdo → mover
//   A / Cruz (0)              → Salto / Freno
//   X / Cuadrado (2), B / Círculo (1), RT (7) → Acción (agua, herramienta, sirena)
//   LB (4) / RB (5)           → Herramienta anterior / siguiente
//   Start (9)                 → Pausa
// En menús: cruceta = flechas, A = Enter, B = Escape, Start = Enter / reanudar.

const STICK_DEADZONE = 0.45;

export interface PadState {
  connected: boolean;
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jump: boolean;
  action: boolean;
  back: boolean;
  prevTool: boolean;
  nextTool: boolean;
  start: boolean;
}

const EMPTY: PadState = {
  connected: false,
  left: false,
  right: false,
  up: false,
  down: false,
  jump: false,
  action: false,
  back: false,
  prevTool: false,
  nextTool: false,
  start: false,
};

function pressed(pad: Gamepad, index: number): boolean {
  const b = pad.buttons[index];
  return !!b && (b.pressed || b.value > 0.5);
}

/** Lee el primer control conectado. Devuelve todo en false si no hay ninguno. */
export function readGamepad(): PadState {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return EMPTY;
  let pads: (Gamepad | null)[];
  try {
    pads = navigator.getGamepads();
  } catch {
    return EMPTY;
  }
  const pad = pads.find((p): p is Gamepad => !!p && p.connected);
  if (!pad) return EMPTY;

  const ax = pad.axes[0] ?? 0;
  const ay = pad.axes[1] ?? 0;

  return {
    connected: true,
    left: pressed(pad, 14) || ax < -STICK_DEADZONE,
    right: pressed(pad, 15) || ax > STICK_DEADZONE,
    up: pressed(pad, 12) || ay < -STICK_DEADZONE,
    down: pressed(pad, 13) || ay > STICK_DEADZONE,
    jump: pressed(pad, 0),
    action: pressed(pad, 2) || pressed(pad, 7),
    back: pressed(pad, 1),
    prevTool: pressed(pad, 4),
    nextTool: pressed(pad, 5),
    start: pressed(pad, 9),
  };
}

export { EMPTY as EMPTY_PAD };
