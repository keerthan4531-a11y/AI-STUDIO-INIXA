/**
 * LMSYS Chatbot Arena-inspired Elo + Bradley-Terry MLE rating engine.
 * Reference: lm-sys/FastChat (fastchat/serve/monitor/rating_systems.py)
 */

export type ArenaWinner = 'a' | 'b' | 'tie';

export interface ArenaMatchRecord {
  id: string;
  modelAId: string;
  modelALabel: string;
  modelBId: string;
  modelBLabel: string;
  winner: ArenaWinner;
  prompt: string;
  latencyAMs: number;
  latencyBMs: number;
  timestamp: number;
}

export interface ModelEloRow {
  modelId: string;
  modelLabel: string;
  elo: number;
  btScore: number; // Order-invariant Bradley-Terry score anchored to 1200 mean
  wins: number;
  losses: number;
  ties: number;
  battles: number;
  winRate: number;
  avgLatencyMs: number;
}

const STORAGE_KEY = 'inixa_arena_elo_v1';
const INITIAL_ELO = 1200;
const MAX_MATCHES = 200;

function getKFactor(battles: number): number {
  return battles < 10 ? 32 : 20;
}

export function expectedScore(ratingA: number, ratingB: number): number {
  return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
}

export function computeEloUpdate(
  ratingA: number,
  ratingB: number,
  battlesA: number,
  battlesB: number,
  winner: ArenaWinner
): { newA: number; newB: number; deltaA: number; deltaB: number } {
  const scoreA = winner === 'a' ? 1 : winner === 'b' ? 0 : 0.5;
  const scoreB = 1 - scoreA;
  const expA = expectedScore(ratingA, ratingB);
  const expB = 1 - expA;

  const deltaA = Math.round(getKFactor(battlesA) * (scoreA - expA));
  const deltaB = Math.round(getKFactor(battlesB) * (scoreB - expB));
  return {
    newA: ratingA + deltaA,
    newB: ratingB + deltaB,
    deltaA,
    deltaB,
  };
}

/**
 * Order-invariant Bradley-Terry MLE estimation using minorization-maximization (MM).
 * Scales scores onto chess-style Elo centered around 1200.
 */
function computeBradleyTerryScores(
  modelIds: string[],
  matches: ArenaMatchRecord[]
): Record<string, number> {
  const scores: Record<string, number> = {};
  if (modelIds.length === 0) return scores;
  if (matches.length === 0) {
    modelIds.forEach((id) => {
      scores[id] = INITIAL_ELO;
    });
    return scores;
  }

  const idxMap = new Map<string, number>();
  modelIds.forEach((id, i) => idxMap.set(id, i));
  const n = modelIds.length;

  // Pairwise wins matrix (ties split 0.5 / 0.5)
  const wins: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const totals: number[] = new Array<number>(n).fill(0);

  for (const m of matches) {
    const i = idxMap.get(m.modelAId);
    const j = idxMap.get(m.modelBId);
    if (i === undefined || j === undefined || i === j) continue;
    if (m.winner === 'a') {
      wins[i][j] += 1;
    } else if (m.winner === 'b') {
      wins[j][i] += 1;
    } else {
      wins[i][j] += 0.5;
      wins[j][i] += 0.5;
    }
    totals[i] += m.winner === 'a' ? 1 : m.winner === 'tie' ? 0.5 : 0;
    totals[j] += m.winner === 'b' ? 1 : m.winner === 'tie' ? 0.5 : 0;
  }

  // Slight Laplace prior (0.25) avoids divergence on undefeated models
  const p = new Array<number>(n).fill(1);
  for (let iter = 0; iter < 80; iter++) {
    const nextP = new Array<number>(n).fill(1);
    for (let i = 0; i < n; i++) {
      let denom = 0;
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const games = wins[i][j] + wins[j][i];
        if (games > 0) {
          denom += games / (p[i] + p[j]);
        }
      }
      if (denom > 0) {
        nextP[i] = Math.max(0.05, (totals[i] + 0.25) / (denom + 0.25));
      }
    }
    // Normalize geometric mean to 1
    const logMean = nextP.reduce((acc, v) => acc + Math.log(v), 0) / n;
    for (let i = 0; i < n; i++) {
      p[i] = Math.exp(Math.log(nextP[i]) - logMean);
    }
  }

  // Convert strength ratios to Elo scale centered at 1200
  const scale = 400 / Math.log(10);
  for (let i = 0; i < n; i++) {
    scores[modelIds[i]] = Math.round(INITIAL_ELO + scale * Math.log(p[i]));
  }
  return scores;
}

export function loadArenaMatches(): ArenaMatchRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ArenaMatchRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveArenaMatches(matches: ArenaMatchRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(matches.slice(-MAX_MATCHES)));
  } catch {
    // Ignore quota errors
  }
}

export function getArenaLeaderboard(matches?: ArenaMatchRecord[]): ModelEloRow[] {
  const history = matches ?? loadArenaMatches();
  const state = new Map<
    string,
    {
      modelLabel: string;
      elo: number;
      wins: number;
      losses: number;
      ties: number;
      battles: number;
      latencySum: number;
      latencyCount: number;
    }
  >();

  const ensure = (id: string, label: string) => {
    let entry = state.get(id);
    if (!entry) {
      entry = {
        modelLabel: label,
        elo: INITIAL_ELO,
        wins: 0,
        losses: 0,
        ties: 0,
        battles: 0,
        latencySum: 0,
        latencyCount: 0,
      };
      state.set(id, entry);
    }
    return entry;
  };

  for (const m of history) {
    const a = ensure(m.modelAId, m.modelALabel);
    const b = ensure(m.modelBId, m.modelBLabel);

    const { newA, newB } = computeEloUpdate(a.elo, b.elo, a.battles, b.battles, m.winner);
    a.elo = newA;
    b.elo = newB;
    a.battles += 1;
    b.battles += 1;

    if (m.winner === 'a') {
      a.wins += 1;
      b.losses += 1;
    } else if (m.winner === 'b') {
      b.wins += 1;
      a.losses += 1;
    } else {
      a.ties += 1;
      b.ties += 1;
    }

    if (m.latencyAMs > 0) {
      a.latencySum += m.latencyAMs;
      a.latencyCount += 1;
    }
    if (m.latencyBMs > 0) {
      b.latencySum += m.latencyBMs;
      b.latencyCount += 1;
    }
  }

  const modelIds = Array.from(state.keys());
  const btScores = computeBradleyTerryScores(modelIds, history);

  return modelIds
    .map((modelId) => {
      const s = state.get(modelId)!;
      const winRate =
        s.battles > 0 ? Math.round(((s.wins + s.ties * 0.5) / s.battles) * 100) : 0;
      return {
        modelId,
        modelLabel: s.modelLabel,
        elo: s.elo,
        btScore: btScores[modelId] ?? INITIAL_ELO,
        wins: s.wins,
        losses: s.losses,
        ties: s.ties,
        battles: s.battles,
        winRate,
        avgLatencyMs: s.latencyCount > 0 ? Math.round(s.latencySum / s.latencyCount) : 0,
      };
    })
    .sort((x, y) => y.btScore - x.btScore || y.elo - x.elo);
}

export function recordArenaVote(input: Omit<ArenaMatchRecord, 'id' | 'timestamp'>): {
  record: ArenaMatchRecord;
  deltaA: number;
  deltaB: number;
  newEloA: number;
  newEloB: number;
  leaderboard: ModelEloRow[];
} {
  const existing = loadArenaMatches();
  const boardBefore = getArenaLeaderboard(existing);
  const beforeA = boardBefore.find((r) => r.modelId === input.modelAId);
  const beforeB = boardBefore.find((r) => r.modelId === input.modelBId);

  const { newA, newB, deltaA, deltaB } = computeEloUpdate(
    beforeA?.elo ?? INITIAL_ELO,
    beforeB?.elo ?? INITIAL_ELO,
    beforeA?.battles ?? 0,
    beforeB?.battles ?? 0,
    input.winner
  );

  const record: ArenaMatchRecord = {
    ...input,
    id: `match-${Date.now()}-${existing.length + 1}`,
    timestamp: Date.now(),
  };

  const updated = [...existing, record].slice(-MAX_MATCHES);
  saveArenaMatches(updated);

  return {
    record,
    deltaA,
    deltaB,
    newEloA: newA,
    newEloB: newB,
    leaderboard: getArenaLeaderboard(updated),
  };
}

export function resetArenaStats(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
