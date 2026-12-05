// Cliente del ranking online (/api/scores). Todo falla de forma silenciosa:
// si no hay internet o la base de datos no está configurada, el juego sigue normal.

export type BoardType = 'campaign' | 'week' | 'stage';

export interface BoardEntry {
  rank: number;
  name: string;
  score: number;
  me: boolean;
}

export interface BoardResult {
  entries: BoardEntry[];
  me: { rank: number; score: number } | null;
  myName: string | null;
}

export interface SubmitResult {
  level: string;
  name: string;
  newBest: boolean;
  stage: { rank: number; score: number } | null;
  week: { rank: number; score: number } | null;
  campaign: { rank: number; score: number } | null;
  stagesCompleted: number;
  stagesTotal: number;
}

export type ApiOutcome<T> = { ok: true; data: T } | { ok: false; error: string; unavailable?: boolean };

const API = '/api/scores';
const PLAYER_KEY = 'edb_player_id';
const NAME_KEY = 'edb_player_name';

function storageGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // almacenamiento bloqueado: se pierde al recargar, no es grave
  }
}

let memoryPlayerId: string | null = null;

/** Identificador anónimo y privado de este navegador (nunca se muestra en el ranking). */
export function getPlayerId(): string {
  const saved = storageGet(PLAYER_KEY);
  if (saved && /^[A-Za-z0-9_-]{16,48}$/.test(saved)) return saved;
  if (!memoryPlayerId) {
    memoryPlayerId =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  }
  storageSet(PLAYER_KEY, memoryPlayerId);
  return memoryPlayerId;
}

export function getSavedName(): string {
  return storageGet(NAME_KEY) ?? '';
}

export function saveName(name: string): void {
  storageSet(NAME_KEY, name);
}

async function call<T>(init?: RequestInit, query = ''): Promise<ApiOutcome<T>> {
  try {
    const res = await fetch(API + query, {
      ...init,
      headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
    });
    const type = res.headers.get('content-type') ?? '';
    if (!type.includes('application/json')) {
      // En `npm run dev` no existe /api: Vite devuelve el HTML del juego
      return { ok: false, error: 'Ranking no disponible', unavailable: true };
    }
    const body = (await res.json()) as { ok?: boolean; error?: string; configured?: boolean } & T;
    if (!res.ok || !body.ok) {
      return {
        ok: false,
        error: body.error ?? 'Error del ranking',
        unavailable: body.configured === false || res.status >= 500,
      };
    }
    return { ok: true, data: body };
  } catch {
    return { ok: false, error: 'Sin conexión con el ranking', unavailable: true };
  }
}

// ── Tickets de etapa ──
// Se pide un ticket al comenzar cada intento; el servidor exige que haya pasado un
// tiempo mínimo entre el ticket y el envío del puntaje, y cada ticket sirve una sola vez.
// Al superar la etapa, el panel del ranking "toma" el ticket de inmediato: así el envío
// usa siempre el ticket de SU etapa, aunque el jugador ya haya pasado a la siguiente.

export interface StageTicket {
  level: string;
  ticket: Promise<string | null>;
  used: boolean;
}

let pendingTicket: StageTicket | null = null;

export function beginStage(level: string): void {
  const ticket = call<{ ticket: string }>({ method: 'POST', body: JSON.stringify({ action: 'start', level }) }).then(
    (r) => (r.ok ? r.data.ticket : null)
  );
  pendingTicket = { level, ticket, used: false };
}

/** Entrega el ticket del intento recién terminado (una sola vez) o null si no hay. */
export function claimTicket(level: string): StageTicket | null {
  if (!pendingTicket || pendingTicket.level !== level) return null;
  const t = pendingTicket;
  pendingTicket = null;
  return t;
}

export async function submitStage(
  handle: StageTicket,
  score: number,
  name: string
): Promise<ApiOutcome<SubmitResult>> {
  if (handle.used) return { ok: false, error: 'Este puntaje ya fue publicado' };
  const ticket = await handle.ticket;
  if (!ticket) return { ok: false, error: 'Ranking no disponible', unavailable: true };
  const result = await call<SubmitResult>({
    method: 'POST',
    body: JSON.stringify({ action: 'submit', ticket, playerId: getPlayerId(), name, score: Math.round(score) }),
  });
  // El ticket se gasta salvo que el problema sea el apodo (para poder corregirlo y reintentar)
  if (result.ok || !/apodo/i.test(result.error)) handle.used = true;
  if (result.ok) saveName(result.data.name);
  return result;
}

export async function fetchBoard(board: BoardType, level?: string): Promise<ApiOutcome<BoardResult>> {
  const params = new URLSearchParams({ board, player: getPlayerId() });
  if (board === 'stage' && level) params.set('level', level);
  return call<BoardResult>(undefined, `?${params.toString()}`);
}

export async function renamePlayer(name: string): Promise<ApiOutcome<{ name: string }>> {
  const result = await call<{ name: string }>({
    method: 'POST',
    body: JSON.stringify({ action: 'rename', playerId: getPlayerId(), name }),
  });
  if (result.ok) saveName(result.data.name);
  return result;
}

/** Misma validación que el servidor (sin el filtro de groserías) para avisar antes de enviar. */
export function localNameError(name: string): string | null {
  const n = name.replace(/\s+/g, ' ').trim();
  if (n.length < 2) return 'Mínimo 2 caracteres';
  if (n.length > 12) return 'Máximo 12 caracteres';
  if (!/^[\p{L}\p{N} ._-]+$/u.test(n)) return 'Solo letras, números, espacio, punto, guion';
  return null;
}
