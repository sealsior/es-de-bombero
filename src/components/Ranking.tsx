import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MUNDO_1_LEVELS } from '../game/levels';
import {
  BoardResult,
  BoardType,
  fetchBoard,
  claimTicket,
  getSavedName,
  localNameError,
  renamePlayer,
  StageTicket,
  submitStage,
  SubmitResult,
} from '../game/leaderboard';

const levelLabel = (id: string) => {
  const lvl = MUNDO_1_LEVELS.find((l) => l.id === id);
  return lvl ? `${lvl.id} ${lvl.name}` : id;
};

/** Evita que las teclas escritas en el campo de texto muevan al bombero o cierren el modal. */
const stopKeys = (e: React.KeyboardEvent) => e.stopPropagation();

const fmt = (n: number) => n.toLocaleString('es-CL');

// ───────────────────────── Panel para publicar puntaje ─────────────────────────

interface RankingSubmitPanelProps {
  levelId: string;
  stageScore: number;
  onOpenRanking: (board: BoardType, level?: string) => void;
}

type SubmitState =
  | { kind: 'ask-name' }
  | { kind: 'sending' }
  | { kind: 'done'; result: SubmitResult }
  | { kind: 'error'; message: string }
  | { kind: 'unavailable' };

export const RankingSubmitPanel: React.FC<RankingSubmitPanelProps> = ({ levelId, stageScore, onOpenRanking }) => {
  // Se toma el ticket de esta etapa al montar el panel (una sola vez)
  const ticketRef = useRef<StageTicket | null | undefined>(undefined);
  if (ticketRef.current === undefined) ticketRef.current = claimTicket(levelId);

  const [name, setName] = useState(getSavedName());
  const [state, setState] = useState<SubmitState>(() =>
    !ticketRef.current ? { kind: 'unavailable' } : getSavedName() ? { kind: 'sending' } : { kind: 'ask-name' }
  );
  const started = useRef(false);

  const send = useCallback(
    async (nick: string) => {
      const handle = ticketRef.current;
      if (!handle) return;
      const localErr = localNameError(nick);
      if (localErr) {
        setState({ kind: 'error', message: localErr });
        return;
      }
      setState({ kind: 'sending' });
      const r = await submitStage(handle, stageScore, nick.trim());
      if (r.ok) setState({ kind: 'done', result: r.data });
      else if (r.unavailable) setState({ kind: 'unavailable' });
      else setState({ kind: 'error', message: r.error });
    },
    [stageScore]
  );

  // Si ya tiene apodo guardado, publica solo
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const saved = getSavedName();
    if (saved && ticketRef.current) void send(saved);
  }, [send]);

  if (state.kind === 'unavailable') return null;

  const canRetryName =
    state.kind === 'ask-name' || (state.kind === 'error' && !!ticketRef.current && !ticketRef.current.used);

  return (
    <div className="bg-[#0f172a] border-2 border-yellow-400/70 px-3 py-2.5 mb-5 font-pixel-ui text-xs sm:text-sm">
      <div className="flex items-center justify-between mb-1.5">
        <span className="font-pixel-title text-[10px] sm:text-xs text-yellow-300">🏆 RANKING ONLINE</span>
        <button
          onClick={() => onOpenRanking('stage', levelId)}
          className="font-pixel-title text-[9px] sm:text-[10px] text-sky-300 hover:text-yellow-300 cursor-pointer"
        >
          VER TABLAS ▶
        </button>
      </div>

      {state.kind === 'sending' && <p className="text-slate-300 animate-pulse">Enviando puntaje…</p>}

      {state.kind === 'done' && (
        <div className="space-y-1 text-slate-200">
          <p>
            <span className="text-yellow-300">{state.result.name}</span>
            {state.result.newBest ? ' · ¡nuevo récord personal!' : ''}
          </p>
          <div className="grid grid-cols-3 gap-2 text-center pt-1">
            <div className="bg-black/30 py-1">
              <div className="text-[10px] text-slate-400">ETAPA</div>
              <div className="text-emerald-300 tabular-nums">#{state.result.stage?.rank ?? '-'}</div>
            </div>
            <div className="bg-black/30 py-1">
              <div className="text-[10px] text-slate-400">SEMANA</div>
              <div className="text-sky-300 tabular-nums">#{state.result.week?.rank ?? '-'}</div>
            </div>
            <div className="bg-black/30 py-1">
              <div className="text-[10px] text-slate-400">CAMPAÑA</div>
              <div className="text-orange-300 tabular-nums">
                {state.result.campaign
                  ? `#${state.result.campaign.rank}`
                  : `${state.result.stagesCompleted}/${state.result.stagesTotal}`}
              </div>
            </div>
          </div>
        </div>
      )}

      {canRetryName && (
        <form
          className="flex flex-col sm:flex-row gap-2 pt-1"
          onSubmit={(e) => {
            e.preventDefault();
            void send(name);
          }}
        >
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={stopKeys}
            maxLength={12}
            autoFocus
            placeholder="Tu apodo (2-12)"
            aria-label="Apodo para el ranking"
            className="flex-1 min-w-0 bg-black/50 border-2 border-slate-500 focus:border-yellow-300 outline-none px-2 py-1.5 text-white font-pixel-ui"
          />
          <button
            type="submit"
            className="px-4 py-1.5 bg-emerald-700 border-2 border-yellow-300 font-pixel-title text-[10px] text-white hover:bg-emerald-600 cursor-pointer"
          >
            PUBLICAR {fmt(stageScore)}
          </button>
        </form>
      )}
      {state.kind === 'error' && <p className="text-red-400 pt-1">{state.message}</p>}
    </div>
  );
};

// ───────────────────────── Pantalla de ranking ─────────────────────────

interface RankingScreenProps {
  initialBoard?: BoardType;
  initialLevel?: string;
  onClose: () => void;
}

const TABS: { id: BoardType; label: string; hint: string }[] = [
  { id: 'campaign', label: 'CAMPAÑA', hint: 'Suma de tus mejores puntajes en las 12 etapas' },
  { id: 'week', label: 'SEMANAL', hint: 'Mejores puntajes de esta semana · se reinicia el lunes' },
  { id: 'stage', label: 'POR ETAPA', hint: 'Mejor puntaje de cada bombero en la etapa' },
];

export const RankingScreen: React.FC<RankingScreenProps> = ({ initialBoard = 'campaign', initialLevel, onClose }) => {
  const [board, setBoard] = useState<BoardType>(initialBoard);
  const [levelIdx, setLevelIdx] = useState(() =>
    Math.max(
      0,
      MUNDO_1_LEVELS.findIndex((l) => l.id === initialLevel)
    )
  );
  const [data, setData] = useState<BoardResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [newName, setNewName] = useState(getSavedName());
  const [nameMsg, setNameMsg] = useState<string | null>(null);
  const levelId = MUNDO_1_LEVELS[levelIdx]?.id ?? '1-1';

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const r = await fetchBoard(board, levelId);
    if (r.ok) setData(r.data);
    else {
      setData(null);
      setError(r.unavailable ? 'El ranking online no está disponible ahora.' : r.error);
    }
    setLoading(false);
  }, [board, levelId]);

  useEffect(() => {
    void load();
  }, [load]);

  // Teclado/control: este modal captura las teclas antes que la pantalla de fondo
  useEffect(() => {
    const tabIds = TABS.map((t) => t.id);
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      // stopImmediatePropagation: también frena a los demás listeners de window (incluidas
      // las teclas simuladas por el control, que se disparan directo sobre window)
      e.stopImmediatePropagation();
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        const i = tabIds.indexOf(board);
        setBoard(tabIds[(i + (e.key === 'ArrowDown' ? 1 : -1) + tabIds.length) % tabIds.length]);
      } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && board === 'stage') {
        e.preventDefault();
        const n = MUNDO_1_LEVELS.length;
        setLevelIdx((i) => (i + (e.key === 'ArrowRight' ? 1 : -1) + n) % n);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [board, onClose]);

  const saveNewName = async () => {
    const err = localNameError(newName);
    if (err) {
      setNameMsg(err);
      return;
    }
    setNameMsg('Guardando…');
    const r = await renamePlayer(newName.trim());
    if (r.ok) {
      setNameMsg(null);
      setEditing(false);
      void load();
    } else setNameMsg(r.error);
  };

  const tab = TABS.find((t) => t.id === board)!;
  const meInTop = data?.entries.some((e) => e.me);
  const myName = data?.myName || getSavedName();

  return (
    <div className="fixed inset-0 z-40 bg-black/85 flex items-center justify-center p-3" onClick={onClose}>
      <div
        className="pixel-panel w-full max-w-lg max-h-[94vh] flex flex-col p-4 sm:p-5 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-pixel-title text-base sm:text-xl text-yellow-300">🏆 RANKING</h2>
          <button
            onClick={onClose}
            className="font-pixel-title text-[10px] px-3 py-1.5 bg-slate-700 border-2 border-slate-400 hover:border-yellow-300 cursor-pointer"
          >
            CERRAR ✕
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5 mb-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setBoard(t.id)}
              className={`py-2 font-pixel-title text-[9px] sm:text-[11px] border-2 cursor-pointer ${
                board === t.id
                  ? 'bg-red-600 border-yellow-300 text-yellow-100'
                  : 'bg-[#161b26] border-slate-600 text-slate-300 hover:border-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {board === 'stage' && (
          <div className="flex items-center justify-between gap-2 mb-2 bg-[#0f172a] border-2 border-slate-600 px-2 py-1.5">
            <button
              onClick={() => setLevelIdx((i) => (i - 1 + MUNDO_1_LEVELS.length) % MUNDO_1_LEVELS.length)}
              className="font-pixel-title text-xs px-2 text-yellow-300 cursor-pointer"
              aria-label="Etapa anterior"
            >
              ◀
            </button>
            <span className="font-pixel-ui text-xs sm:text-sm text-center truncate">{levelLabel(levelId)}</span>
            <button
              onClick={() => setLevelIdx((i) => (i + 1) % MUNDO_1_LEVELS.length)}
              className="font-pixel-title text-xs px-2 text-yellow-300 cursor-pointer"
              aria-label="Etapa siguiente"
            >
              ▶
            </button>
          </div>
        )}

        <p className="font-pixel-ui text-[11px] sm:text-xs text-slate-400 mb-2">{tab.hint}</p>

        <div className="flex-1 min-h-[200px] overflow-y-auto bg-[#0b0f19] border-2 border-slate-700 font-pixel-ui text-xs sm:text-sm">
          {loading && <p className="p-4 text-center text-slate-400 animate-pulse">Cargando…</p>}
          {!loading && error && <p className="p-4 text-center text-red-400">{error}</p>}
          {!loading && !error && data && data.entries.length === 0 && (
            <p className="p-4 text-center text-slate-400">
              Nadie en esta tabla todavía.
              <br />
              ¡Sé el primer bombero en aparecer!
            </p>
          )}
          {!loading &&
            !error &&
            data?.entries.map((e) => (
              <div
                key={e.rank}
                className={`flex items-center gap-3 px-3 py-1.5 border-b border-slate-800 ${
                  e.me ? 'bg-yellow-500/20 text-yellow-200' : e.rank % 2 ? 'bg-white/[0.02]' : ''
                }`}
              >
                <span
                  className={`w-8 tabular-nums text-right ${
                    e.rank === 1 ? 'text-yellow-300' : e.rank === 2 ? 'text-slate-200' : e.rank === 3 ? 'text-orange-300' : 'text-slate-500'
                  }`}
                >
                  {e.rank === 1 ? '🥇' : e.rank === 2 ? '🥈' : e.rank === 3 ? '🥉' : `${e.rank}.`}
                </span>
                <span className="flex-1 truncate">{e.name}</span>
                <span className="tabular-nums text-emerald-300">{fmt(e.score)}</span>
              </div>
            ))}
        </div>

        {!loading && !error && data?.me && !meInTop && (
          <div className="flex items-center gap-3 px-3 py-1.5 mt-1 bg-yellow-500/20 text-yellow-200 font-pixel-ui text-xs sm:text-sm border-2 border-yellow-500/40">
            <span className="w-8 tabular-nums text-right">{data.me.rank}.</span>
            <span className="flex-1 truncate">{myName || 'Tú'}</span>
            <span className="tabular-nums">{fmt(data.me.score)}</span>
          </div>
        )}

        <div className="mt-3 font-pixel-ui text-xs">
          {editing ? (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void saveNewName();
              }}
            >
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={stopKeys}
                maxLength={12}
                autoFocus
                placeholder="Nuevo apodo"
                aria-label="Nuevo apodo"
                className="flex-1 min-w-0 bg-black/50 border-2 border-slate-500 focus:border-yellow-300 outline-none px-2 py-1.5 text-white"
              />
              <button
                type="submit"
                className="px-3 py-1.5 bg-emerald-700 border-2 border-yellow-300 font-pixel-title text-[10px] cursor-pointer"
              >
                GUARDAR
              </button>
            </form>
          ) : (
            <div className="flex items-center justify-between text-slate-400">
              <span>
                Tu apodo: <span className="text-yellow-300">{myName || '— (se pide al pasar una etapa)'}</span>
              </span>
              {myName && (
                <button onClick={() => setEditing(true)} className="text-sky-300 hover:text-yellow-300 cursor-pointer">
                  cambiar
                </button>
              )}
            </div>
          )}
          {nameMsg && <p className="text-red-400 pt-1">{nameMsg}</p>}
        </div>
      </div>
    </div>
  );
};
