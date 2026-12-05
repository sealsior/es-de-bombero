/**
 * Ranking online de ES DE BOMBERO (Vercel Function + Upstash Redis).
 *
 *   GET    /api/scores?board=campaign|week|stage&level=1-1&player=<id>   → top 20 + tu posición
 *   POST   /api/scores { action: 'start', level }                          → ticket firmado
 *   POST   /api/scores { action: 'submit', ticket, playerId, name, score } → guarda el puntaje
 *   POST   /api/scores { action: 'rename', playerId, name }                → cambia el apodo
 *   DELETE /api/scores?name=<apodo>   (cabecera x-admin-key: ADMIN_KEY)    → borra a un tramposo
 *
 * Tablas:
 *   - Por etapa: el mejor puntaje de cada jugador en esa etapa.
 *   - Campaña:   suma de los mejores puntajes de las 12 etapas (solo si las completó todas).
 *   - Semanal:   suma de los mejores puntajes por etapa logrados esta semana (lunes a domingo, hora de Chile).
 *
 * Anti-trampas: ticket firmado al empezar la etapa (de un solo uso y con tiempo mínimo),
 * tope de puntaje por etapa, límite de envíos por IP y filtro de apodos.
 *
 * Variables de entorno:
 *   KV_REST_API_URL / KV_REST_API_TOKEN  (las crea la integración de Upstash en Vercel)
 *   SCORE_SECRET (opcional; clave para firmar tickets. Si falta, se usa el token de Redis)
 *   ADMIN_KEY    (opcional; habilita DELETE para moderar)
 */
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { Redis } from '@upstash/redis';

// ─────────────────────────── Configuración ───────────────────────────

export const LEVEL_IDS = ['1-1', '1-2', '1-3', '1-4', '1-5', '1-6', '1-7', '1-8', '1-9', '1-10', '1-11', '1-12'];
const MAX_STAGE_SCORE = 60_000; // tope generoso por etapa (combos x5 incluidos)
const MIN_STAGE_SECONDS = 15; // nadie termina una etapa en menos de esto
const TICKET_MAX_AGE_SECONDS = 3 * 60 * 60; // 3 h (incluye pausas largas)
const TOP_N = 20;
const RATE_LIMIT = 40; // envíos (start+submit+rename) por IP…
const RATE_WINDOW_SECONDS = 600; // …cada 10 minutos
const WEEK_TTL_SECONDS = 35 * 24 * 60 * 60;

const K = {
  names: 'edb:names',
  stage: (lvl: string) => `edb:stage:${lvl}`,
  campaign: 'edb:campaign',
  playerBests: (pid: string) => `edb:p:${pid}`,
  week: (wk: string) => `edb:week:${wk}`,
  weekBests: (wk: string, pid: string) => `edb:week:${wk}:p:${pid}`,
  usedTicket: (nonce: string) => `edb:ticket:${nonce}`,
  rate: (ip: string, bucket: number) => `edb:rl:${ip}:${bucket}`,
  nameOwner: (norm: string) => `edb:nameowner:${norm}`,
};

// ─────────────────────────── Almacenamiento ───────────────────────────

/** Operaciones mínimas que necesita el ranking (permite probar con un Redis simulado). */
export interface Store {
  zAddMax(key: string, member: string, score: number): Promise<void>;
  zSet(key: string, member: string, score: number): Promise<void>;
  zTop(key: string, n: number): Promise<{ member: string; score: number }[]>;
  zRankDesc(key: string, member: string): Promise<number | null>;
  zScore(key: string, member: string): Promise<number | null>;
  zRem(key: string, member: string): Promise<void>;
  hSet(key: string, field: string, value: string): Promise<void>;
  hGet(key: string, field: string): Promise<string | null>;
  hGetAll(key: string): Promise<Record<string, string>>;
  hMGet(key: string, fields: string[]): Promise<(string | null)[]>;
  hDel(key: string, field: string): Promise<void>;
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  setNx(key: string, ttlSeconds: number): Promise<boolean>;
  incrWithTtl(key: string, ttlSeconds: number): Promise<number>;
  expire(key: string, ttlSeconds: number): Promise<void>;
  del(key: string): Promise<void>;
}

function upstashStore(redis: Redis): Store {
  const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
  return {
    async zAddMax(key, member, score) {
      await redis.zadd(key, { gt: true }, { score, member });
    },
    async zSet(key, member, score) {
      await redis.zadd(key, { score, member });
    },
    async zTop(key, n) {
      const flat = (await redis.zrange(key, 0, n - 1, { rev: true, withScores: true })) as unknown[];
      const out: { member: string; score: number }[] = [];
      for (let i = 0; i + 1 < flat.length; i += 2) out.push({ member: String(flat[i]), score: Number(flat[i + 1]) });
      return out;
    },
    async zRankDesc(key, member) {
      return num(await redis.zrevrank(key, member));
    },
    async zScore(key, member) {
      return num(await redis.zscore(key, member));
    },
    async zRem(key, member) {
      await redis.zrem(key, member);
    },
    async hSet(key, field, value) {
      await redis.hset(key, { [field]: value });
    },
    async hGet(key, field) {
      const v = await redis.hget(key, field);
      return v === null || v === undefined ? null : String(v);
    },
    async hGetAll(key) {
      // Sin deserialización automática Upstash devuelve [campo, valor, campo, valor…]
      const v = (await redis.hgetall(key)) as unknown;
      const out: Record<string, string> = {};
      if (Array.isArray(v)) {
        for (let i = 0; i + 1 < v.length; i += 2) out[String(v[i])] = String(v[i + 1]);
      } else if (v && typeof v === 'object') {
        for (const [k, val] of Object.entries(v)) out[k] = String(val);
      }
      return out;
    },
    async hMGet(key, fields) {
      if (fields.length === 0) return [];
      // Sin deserialización automática Upstash devuelve los valores en el orden de los campos
      const v = (await redis.hmget(key, ...fields)) as unknown;
      if (Array.isArray(v)) return fields.map((_, i) => (v[i] === null || v[i] === undefined ? null : String(v[i])));
      const rec = (v ?? {}) as Record<string, unknown>;
      return fields.map((f) => (rec[f] === null || rec[f] === undefined ? null : String(rec[f])));
    },
    async hDel(key, field) {
      await redis.hdel(key, field);
    },
    async get(key) {
      const v = await redis.get(key);
      return v === null || v === undefined ? null : String(v);
    },
    async set(key, value) {
      await redis.set(key, value);
    },
    async setNx(key, ttlSeconds) {
      return (await redis.set(key, '1', { nx: true, ex: ttlSeconds })) === 'OK';
    },
    async incrWithTtl(key, ttlSeconds) {
      const n = await redis.incr(key);
      if (n === 1) await redis.expire(key, ttlSeconds);
      return n;
    },
    async expire(key, ttlSeconds) {
      await redis.expire(key, ttlSeconds);
    },
    async del(key) {
      await redis.del(key);
    },
  };
}

let storeOverride: Store | null = null;
/** Solo para pruebas */
export function __setStoreForTests(s: Store | null) {
  storeOverride = s;
}

function getStore(): Store | null {
  if (storeOverride) return storeOverride;
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return upstashStore(new Redis({ url, token, automaticDeserialization: false }));
}

function getSecret(): string {
  return (
    process.env.SCORE_SECRET ||
    process.env.KV_REST_API_TOKEN ||
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    'edb-dev-secret'
  );
}

// ─────────────────────────── Utilidades ───────────────────────────

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

const fail = (status: number, error: string) => json({ ok: false, error }, status);

function clientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for') ?? '';
  return (fwd.split(',')[0] || req.headers.get('x-real-ip') || 'unknown').trim().slice(0, 64);
}

const PLAYER_ID_RE = /^[A-Za-z0-9_-]{16,48}$/;

/** Semana ISO en hora de Chile, ej. "2026-W49". Se reinicia el lunes a las 00:00 (America/Santiago). */
export function currentWeekKey(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Santiago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const d = new Date(Date.UTC(get('year'), get('month') - 1, get('day')));
  const dayNum = d.getUTCDay() || 7; // lunes=1 … domingo=7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum); // jueves de la misma semana
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

// ─────────────────────────── Apodos ───────────────────────────

// Filtro básico de apodos. Se compara sin tildes y traduciendo números/símbolos típicos
// (0→o, 1→i, 3→e, 4→a, 5→s, 7→t, @→a, $→s).
// BANNED_ANYWHERE: se rechaza si aparece en cualquier parte del apodo.
// BANNED_WORDS: se rechaza solo como palabra completa (evita falsos positivos como "Penélope" o "Diputado").
const BANNED_ANYWHERE = [
  'ctm', 'csm', 'conchetu', 'conchatu', 'conchesu', 'conchasu', 'culiao', 'culiado', 'qliao',
  'maricon', 'maraco', 'pichula', 'mierda', 'chupal', 'violad', 'nazi', 'hitler', 'fuck', 'shit',
  'bitch', 'nigg', 'negrata', 'porno', 'cocain',
];
const BANNED_WORDS = [
  'puta', 'puto', 'putas', 'putos', 'pene', 'raja', 'weco', 'sexo', 'xxx', 'culia', 'qlia', 'ql',
  'verga', 'admin', 'moderador',
];

function normalizeForFilter(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's');
}

function isBannedName(name: string): boolean {
  // Separa palabras por espacios/símbolos y por mayúsculas internas ("ElPutoAmo" → el puto amo)
  const words = normalizeForFilter(name.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2'))
    .split(/[^a-zñ]+/)
    .filter(Boolean);
  const joined = words.join('');
  return BANNED_ANYWHERE.some((w) => joined.includes(w)) || words.some((w) => BANNED_WORDS.includes(w));
}

/** Devuelve el apodo limpio o un mensaje de error. */
export function validateName(raw: unknown): { name: string } | { error: string } {
  if (typeof raw !== 'string') return { error: 'Falta el apodo' };
  const name = raw.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (name.length < 2) return { error: 'El apodo debe tener al menos 2 caracteres' };
  if (name.length > 12) return { error: 'El apodo puede tener hasta 12 caracteres' };
  if (!/^[\p{L}\p{N} ._-]+$/u.test(name)) return { error: 'Usa solo letras, números, espacio, punto, guion' };
  if (isBannedName(name)) return { error: 'Ese apodo no está permitido' };
  return { name };
}

/** Clave para comparar apodos sin importar mayúsculas/tildes/espacios (evita duplicados exactos). */
const nameKey = (name: string) =>
  name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ]/g, '');

/** Reserva el apodo para este jugador. Devuelve false si otro jugador ya lo usa. */
async function claimName(store: Store, playerId: string, name: string): Promise<boolean> {
  const key = K.nameOwner(nameKey(name));
  const owner = await store.get(key);
  if (owner && owner !== playerId) return false;
  const previous = await store.hGet(K.names, playerId);
  if (previous && nameKey(previous) !== nameKey(name)) {
    const prevKey = K.nameOwner(nameKey(previous));
    if ((await store.get(prevKey)) === playerId) await store.del(prevKey);
  }
  await store.set(key, playerId);
  await store.hSet(K.names, playerId, name);
  return true;
}

// ─────────────────────────── Tickets ───────────────────────────

function b64url(buf: Buffer | string) {
  return Buffer.from(buf).toString('base64url');
}

function sign(payload: string) {
  return createHmac('sha256', getSecret()).update(payload).digest('base64url');
}

export function issueTicket(level: string, nowMs = Date.now()): string {
  const payload = b64url(JSON.stringify({ l: level, t: nowMs, n: randomBytes(9).toString('base64url') }));
  return `${payload}.${sign(payload)}`;
}

function readTicket(ticket: unknown): { l: string; t: number; n: string } | null {
  if (typeof ticket !== 'string' || ticket.length > 300) return null;
  const [payload, sig] = ticket.split('.');
  if (!payload || !sig) return null;
  const expected = Buffer.from(sign(payload));
  const got = Buffer.from(sig);
  if (expected.length !== got.length || !timingSafeEqual(expected, got)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (typeof data.l !== 'string' || typeof data.t !== 'number' || typeof data.n !== 'string') return null;
    return data;
  } catch {
    return null;
  }
}

// ─────────────────────────── Lógica del ranking ───────────────────────────

const sumValues = (rec: Record<string, string>) => Object.values(rec).reduce((a, v) => a + (Number(v) || 0), 0);

async function position(store: Store, key: string, playerId: string) {
  const [rank, score] = await Promise.all([store.zRankDesc(key, playerId), store.zScore(key, playerId)]);
  return rank === null || score === null ? null : { rank: rank + 1, score };
}

async function submitScore(store: Store, body: Record<string, unknown>, nowMs = Date.now()) {
  const t = readTicket(body.ticket);
  if (!t) return fail(400, 'Ticket inválido');
  if (!LEVEL_IDS.includes(t.l)) return fail(400, 'Etapa desconocida');
  const elapsed = (nowMs - t.t) / 1000;
  if (elapsed < MIN_STAGE_SECONDS) return fail(400, 'Demasiado rápido');
  if (elapsed > TICKET_MAX_AGE_SECONDS) return fail(400, 'Ticket vencido');

  const playerId = body.playerId;
  if (typeof playerId !== 'string' || !PLAYER_ID_RE.test(playerId)) return fail(400, 'Jugador inválido');
  const score = body.score;
  if (typeof score !== 'number' || !Number.isInteger(score) || score < 0 || score > MAX_STAGE_SCORE) {
    return fail(400, 'Puntaje inválido');
  }
  const v = validateName(body.name);
  if ('error' in v) return fail(400, v.error);

  // El apodo se revisa antes de gastar el ticket, para poder corregirlo y reintentar
  const owner = await store.get(K.nameOwner(nameKey(v.name)));
  if (owner && owner !== playerId) return fail(409, 'Ese apodo ya lo usa otro bombero');

  // Un ticket sirve una sola vez
  if (!(await store.setNx(K.usedTicket(t.n), TICKET_MAX_AGE_SECONDS + 3600))) return fail(409, 'Ticket ya usado');
  if (!(await claimName(store, playerId, v.name))) return fail(409, 'Ese apodo ya lo usa otro bombero');

  const level = t.l;

  // Por etapa (mejor histórico del jugador)
  await store.zAddMax(K.stage(level), playerId, score);
  const prevBest = Number((await store.hGet(K.playerBests(playerId), level)) ?? 0);
  if (score > prevBest) await store.hSet(K.playerBests(playerId), level, String(score));

  // Campaña: suma de mejores por etapa, solo con las 12 etapas
  const bests = await store.hGetAll(K.playerBests(playerId));
  const completed = LEVEL_IDS.filter((id) => id in bests).length;
  if (completed === LEVEL_IDS.length) await store.zSet(K.campaign, playerId, sumValues(bests));

  // Semanal
  const wk = currentWeekKey(new Date(nowMs));
  const wkKey = K.weekBests(wk, playerId);
  const prevWeek = Number((await store.hGet(wkKey, level)) ?? 0);
  if (score > prevWeek) await store.hSet(wkKey, level, String(score));
  await store.expire(wkKey, WEEK_TTL_SECONDS);
  await store.zSet(K.week(wk), playerId, sumValues(await store.hGetAll(wkKey)));
  await store.expire(K.week(wk), WEEK_TTL_SECONDS);

  const [stagePos, campaignPos, weekPos] = await Promise.all([
    position(store, K.stage(level), playerId),
    position(store, K.campaign, playerId),
    position(store, K.week(wk), playerId),
  ]);

  return json({
    ok: true,
    level,
    name: v.name,
    newBest: score > prevBest,
    stage: stagePos,
    week: weekPos,
    campaign: campaignPos,
    stagesCompleted: completed,
    stagesTotal: LEVEL_IDS.length,
  });
}

async function readBoard(store: Store, url: URL) {
  const board = url.searchParams.get('board') ?? 'campaign';
  let key: string;
  if (board === 'campaign') key = K.campaign;
  else if (board === 'week') key = K.week(currentWeekKey());
  else if (board === 'stage') {
    const level = url.searchParams.get('level') ?? '';
    if (!LEVEL_IDS.includes(level)) return fail(400, 'Etapa desconocida');
    key = K.stage(level);
  } else return fail(400, 'Tabla desconocida');

  const top = await store.zTop(key, TOP_N);
  const names = await store.hMGet(
    K.names,
    top.map((e) => e.member)
  );
  const player = url.searchParams.get('player');
  const validPlayer = player && PLAYER_ID_RE.test(player) ? player : null;

  const entries = top.map((e, i) => ({
    rank: i + 1,
    name: names[i] ?? '???',
    score: e.score,
    me: validPlayer === e.member,
  }));
  const me = validPlayer ? await position(store, key, validPlayer) : null;
  const myName = validPlayer ? await store.hGet(K.names, validPlayer) : null;
  return json({ ok: true, board, week: board === 'week' ? currentWeekKey() : undefined, entries, me, myName });
}

async function removePlayerByName(store: Store, name: string) {
  const owner = await store.get(K.nameOwner(nameKey(name)));
  if (!owner) return fail(404, 'No existe ese apodo');
  await store.zRem(K.campaign, owner);
  for (const lvl of LEVEL_IDS) await store.zRem(K.stage(lvl), owner);
  const wk = currentWeekKey();
  await store.zRem(K.week(wk), owner);
  await store.del(K.weekBests(wk, owner));
  await store.del(K.playerBests(owner));
  await store.hDel(K.names, owner);
  await store.del(K.nameOwner(nameKey(name)));
  return json({ ok: true, removed: name });
}

// ─────────────────────────── Handlers HTTP ───────────────────────────

const notConfigured = () =>
  json({ ok: false, configured: false, error: 'Ranking sin base de datos configurada' }, 503);

export async function GET(request: Request): Promise<Response> {
  const store = getStore();
  if (!store) return notConfigured();
  try {
    return await readBoard(store, new URL(request.url));
  } catch (err) {
    console.error('[ranking] GET', err);
    return fail(500, 'Error del servidor');
  }
}

export async function POST(request: Request): Promise<Response> {
  const store = getStore();
  if (!store) return notConfigured();
  try {
    const ip = clientIp(request);
    const bucket = Math.floor(Date.now() / 1000 / RATE_WINDOW_SECONDS);
    if ((await store.incrWithTtl(K.rate(ip, bucket), RATE_WINDOW_SECONDS)) > RATE_LIMIT) {
      return fail(429, 'Demasiados envíos, espera unos minutos');
    }

    const text = await request.text();
    if (text.length > 2000) return fail(413, 'Solicitud muy grande');
    let body: Record<string, unknown>;
    try {
      body = JSON.parse(text);
    } catch {
      return fail(400, 'JSON inválido');
    }

    if (body.action === 'start') {
      if (typeof body.level !== 'string' || !LEVEL_IDS.includes(body.level)) return fail(400, 'Etapa desconocida');
      return json({ ok: true, ticket: issueTicket(body.level) });
    }
    if (body.action === 'submit') return await submitScore(store, body);
    if (body.action === 'rename') {
      const playerId = body.playerId;
      if (typeof playerId !== 'string' || !PLAYER_ID_RE.test(playerId)) return fail(400, 'Jugador inválido');
      const v = validateName(body.name);
      if ('error' in v) return fail(400, v.error);
      if (!(await claimName(store, playerId, v.name))) return fail(409, 'Ese apodo ya lo usa otro bombero');
      return json({ ok: true, name: v.name });
    }
    return fail(400, 'Acción desconocida');
  } catch (err) {
    console.error('[ranking] POST', err);
    return fail(500, 'Error del servidor');
  }
}

export async function DELETE(request: Request): Promise<Response> {
  const store = getStore();
  if (!store) return notConfigured();
  const adminKey = process.env.ADMIN_KEY;
  const given = request.headers.get('x-admin-key') ?? '';
  if (!adminKey || given.length !== adminKey.length || !timingSafeEqual(Buffer.from(given), Buffer.from(adminKey))) {
    return fail(403, 'No autorizado');
  }
  const name = new URL(request.url).searchParams.get('name');
  if (!name) return fail(400, 'Falta ?name=');
  return removePlayerByName(store, name);
}
