export type Member = {
  id: number;
  level: number;
  rank: number;
  shiny: boolean;
  shinyBonus: number;
  taste: string;
  tastePct: number;
  penalty: string;
  penaltyPct: number;
  ban: string[];
};

export type DexEntry = {
  id: number;
  name: string;
  types: string[];
  bst: number;
  legendary: boolean;
  mythical: boolean;
};

export type Named = { id: number; name: string };

export type PageData = {
  names: Record<string, string>;
  moves: Record<string, string>;
  dex: DexEntry[];
  chart: Record<string, Record<string, number>>;
  types: string[];
  elite: Named[];
  chroma: Named[];
  mega: Named[];
  zone: Named[];
  roam: Named[];
  chapterRaid: { id: number; name: string; region: string; chapter: number }[];
  events: Named[];
  leagues: string[];
  gyms: { id: number; name: string }[];
  chapters: { id: number; name: string; region: string }[];
  candy: string[];
  under: string[];
  bloc: Named[];
  raids: number[];
};

export type BattleLogRow = {
  from: number | null;
  to: number | null;
  move: string | null;
  dmg: number;
  foe: boolean;
  hp: number | null;
};

export type DamageMove = {
  key: string;
  damage: boolean;
  type?: string;
  power?: number;
  eff?: number;
  stab?: boolean;
  min?: number;
  max?: number;
  critMin?: number;
  critMax?: number;
  hpMin?: number;
  hpMax?: number;
  koBest?: number | null;
  koWorst?: number | null;
  ohko?: boolean;
  ohkoAlways?: boolean;
};

export type DamageCalcResult = {
  boss: { id: number; hp: number; power: number };
  allies: { id: number; hp: number; moves: DamageMove[] }[];
  bossHits: { id: number; hp: number; moves: DamageMove[] }[];
};

export type SimApi = {
  run: (req: Record<string, unknown>) => Record<string, unknown>;
  damageCalc: (req: Record<string, unknown>) => DamageCalcResult;
  sample: (
    req: Record<string, unknown>,
    seed: number,
    idx: number,
  ) => { res: Record<string, unknown>; log: BattleLogRow[] };
  data: {
    stats: Record<string, { base: Record<string, number>; types: string[]; learn: [number, string][] }>;
    moves: Record<string, { type: string; cat: string; power: number; accuracy: number }>;
  };
};
