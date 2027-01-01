/**
 * Self-contained "My Box" import, storage, rule-validation, and Team Builder module
 * for Poke'Catch Battle Simulator (v0.6.41).
 *
 * CSP-safe (no eval, no new Function, no string setTimeout).
 * Zero external dependencies — ready to port directly to GitHub Pages or embed in Canvas.
 */

export type BoxTaste = {
  h: string;
  up?: Record<string, number>;
};

export type BoxMon = {
  uid: string;
  id: number;
  level: number;
  rank: number;
  shiny: boolean;
  taste?: BoxTaste;
  ban?: string[];
  shinyBonus?: number;
  source?: "team" | "box" | "pension" | "under" | string;
};

export type StoredBox = {
  format: string;
  version: number;
  game?: string;
  exportedAt?: string;
  importedAt: string;
  mons: BoxMon[];
};

export type SimMember = {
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

export type DexInfo = {
  id: number;
  name: string;
  types: string[];
  bst: number;
  legendary: boolean;
  mythical: boolean;
};

export type SimApiLike = {
  run: (req: Record<string, unknown>) => Record<string, unknown>;
  data: {
    stats: Record<string, { base: Record<string, number>; types: string[]; learn: [number, string][] }>;
    moves: Record<string, { type: string; cat: string; power: number; accuracy: number }>;
  };
};

export type TeamBuilderResult = {
  team: SimMember[];
  uids: string[];
  winRate: number;
  avgDamage?: number;
  medianFloor?: number;
  runs: number;
  raw: Record<string, unknown>;
};

export type TeamBuilderProgress = {
  phase: string;
  done: number;
  total: number;
  bestRate: number;
};

export const BOX_STORAGE_KEY = "pcsim-my-box-v1";

export const BOOKMARKLET_URL = "javascript:(function()%7Bvar%20K%3D%22gachamon-save-v1%22%3Bfunction%20A(m)%7Btry%7Balert(%22%5BPoke'Catch%20Box%20Export%5D%20%22%2Bm)%7Dcatch(e)%7B%7D%7Dfunction%20U(r)%7Bif(!r%7C%7Ctypeof%20r!%3D%22object%22)return%20null%3Bif(r.fmt!%3D%3D2%7C%7C!r.mz%7C%7C!Array.isArray(r.mz.m))return%20r%3Bvar%20z%3Dr.mz%2CR%3DArray.isArray(z.r)%3Fz.r%3A%5B%5D%2CW%3DArray.isArray(z.w)%3Fz.w%3A%5B%5D%3Breturn%20Object.assign(%7B%7D%2Cr%2C%7Bmons%3Az.m.map(function(e)%7Bif(!Array.isArray(e))return%20e%3Bvar%20m%3D%7Bshiny%3Afalse%7D%3Bif(e%5B0%5D!%3Dnull)m.uid%3De%5B0%5D%3Bif(e%5B1%5D!%3Dnull)m.id%3De%5B1%5D%3Bif(e%5B2%5D!%3Dnull)m.level%3De%5B2%5D%3Bif(e%5B3%5D!%3Dnull)m.xp%3De%5B3%5D%3Bif(e%5B4%5D!%3Dnull%26%26R%5Be%5B4%5D%5D!%3D%3Dvoid%200)m.reg%3DR%5Be%5B4%5D%5D%3Bif(e%5B5%5D!%3Dnull%26%26W%5Be%5B5%5D%5D!%3D%3Dvoid%200)m.where%3DW%5Be%5B5%5D%5D%3Bif(e%5B7%5D%26%26typeof%20e%5B7%5D%3D%3D%22object%22%26%26!Array.isArray(e%5B7%5D))for(var%20k%20in%20e%5B7%5D)if(Object.prototype.hasOwnProperty.call(e%5B7%5D%2Ck)%26%26k!%3D%3D%22__proto__%22%26%26k!%3D%3D%22constructor%22%26%26k!%3D%3D%22prototype%22)m%5Bk%5D%3De%5B7%5D%5Bk%5D%3Breturn%20m%7D)%7D)%7Dfunction%20P(m%2Csrc)%7Bif(!m%7C%7Ctypeof%20m!%3D%22object%22%7C%7Cm.lent)return%20null%3Bvar%20id%3DNumber(m.id)%3Bif(!Number.isInteger(id)%7C%7Cid%3C%3D0)return%20null%3Bvar%20o%3D%7Buid%3Atypeof%20m.uid%3D%3D%22string%22%26%26m.uid%3Fm.uid%3Aid%2B%22-%22%2BMath.random().toString(36).slice(2%2C8)%2Cid%3Aid%2Clevel%3AMath.max(1%2CMath.min(100%2CMath.floor(Number(m.level)%7C%7C1)))%2Crank%3AMath.max(0%2CMath.min(5%2CMath.floor(Number(m.rank)%7C%7C0)))%2Cshiny%3A!!m.shiny%2Csource%3Asrc%7D%3Bif(m.taste%26%26typeof%20m.taste%3D%3D%22object%22%26%26typeof%20m.taste.h%3D%3D%22string%22)%7Bvar%20up%3D%7B%7D%3Bif(m.taste.up%26%26typeof%20m.taste.up%3D%3D%22object%22)for(var%20k%20in%20m.taste.up)if(Object.prototype.hasOwnProperty.call(m.taste.up%2Ck)%26%26Number(m.taste.up%5Bk%5D)%3E0)up%5Bk%5D%3DNumber(m.taste.up%5Bk%5D)%3Bo.taste%3D%7Bh%3Am.taste.h%2Cup%3Aup%7D%7Dif(Array.isArray(m.ban)%26%26m.ban.length)o.ban%3Dm.ban.filter(function(x)%7Breturn%20typeof%20x%3D%3D%22string%22%26%26x%7D)%3Bif(typeof%20m.sb%3D%3D%22number%22%26%26m.sb%3E%3D0)o.shinyBonus%3Dm.sb%3Breturn%20o%7Dtry%7Bvar%20raw%3DlocalStorage.getItem(K)%3Bif(!raw)%7BA(%22No%20Poke'Catch%20save%20found.%20Open%20https%3A%2F%2Fpokecatch-online.app%20first.%22)%3Breturn%7Dvar%20s%3DU(JSON.parse(raw))%2CT%3Dnew%20Set(Array.isArray(s.team)%3Fs.team%3A%5B%5D)%2CS%3Dnew%20Set()%2CM%3D%5B%5D%3Bfunction%20add(m%2Csrc)%7Bvar%20o%3DP(m%2Csrc)%3Bif(!o%7C%7CS.has(o.uid))return%3BS.add(o.uid)%3BM.push(o)%7Dif(Array.isArray(s.mons))s.mons.forEach(function(m)%7Badd(m%2Cm%26%26T.has(m.uid)%3F%22team%22%3A%22box%22)%7D)%3Bif(s.pension%26%26Array.isArray(s.pension.mons))s.pension.mons.forEach(function(p)%7Bif(p%26%26p.mon)add(p.mon%2C%22pension%22)%7D)%3Bif(s.under%26%26Array.isArray(s.under.slots))s.under.slots.forEach(function(sl)%7Bif(sl%26%26Array.isArray(sl.mons))sl.mons.forEach(function(m)%7Badd(m%2C%22under%22)%7D)%7D)%3Bvar%20out%3D%7Bformat%3A%22pcsim-box%22%2Cversion%3A1%2Cgame%3A%220.6.41%22%2CexportedAt%3Anew%20Date().toISOString()%2Ccount%3AM.length%2Cmons%3AM%7D%3Bvar%20b%3Dnew%20Blob(%5BJSON.stringify(out)%5D%2C%7Btype%3A%22application%2Fjson%22%7D)%2Cu%3DURL.createObjectURL(b)%2Ca%3Ddocument.createElement(%22a%22)%3Ba.href%3Du%3Ba.download%3D%22pokecatch-box.json%22%3Bdocument.body.appendChild(a)%3Ba.click()%3Ba.remove()%3BsetTimeout(function()%7BURL.revokeObjectURL(u)%7D%2C3e4)%7Dcatch(e)%7BA(%22Export%20failed%3A%20%22%2B(e%26%26e.message%7C%7Ce))%7D%7D)()%3B";

// Matches engine v0.6.41 constants exactly
export const MEGA_IDS = new Set<number>([
  70031, 70061, 70062, 70091, 70151, 70181, 70651, 70801, 70941, 71151,
  71271, 71301, 71421, 71501, 71502, 71811, 72081, 72121, 72141, 72291,
  72481, 72541, 72571, 72601, 72821, 73021, 73031, 73061, 73081, 73101,
  73191, 73231, 73341, 73541, 73591, 73621, 73731, 73761, 73801, 73811,
  73821, 73831, 73841, 74281, 74451, 74481, 74601, 74751, 75311, 77191,
]);

export const NO_SHINY_IDS = new Set<number>([90125, 90225]);

export const SINGLE_FAMILIES: Record<number, number> = {
  386: 386, 479: 479, 487: 487, 492: 492, 493: 493, 641: 641, 642: 642, 645: 645, 646: 646, 648: 648, 649: 649, 720: 720,
  38601: 386, 38602: 386, 38603: 386,
  47901: 479, 47902: 479, 47903: 479, 47904: 479, 47905: 479,
  48701: 487, 49201: 492,
  49301: 493, 49302: 493, 49303: 493, 49304: 493, 49305: 493, 49306: 493, 49307: 493, 49308: 493, 49309: 493,
  49310: 493, 49311: 493, 49312: 493, 49313: 493, 49314: 493, 49315: 493, 49316: 493, 49317: 493,
  64101: 641, 64201: 642, 64501: 645, 64601: 646, 64602: 646, 64801: 648,
  64901: 649, 64902: 649, 64903: 649, 64904: 649, 72001: 720,
};

export const APART_PAIRS: [number, number][] = [
  [643, 64602], // Reshiram vs Kyurem White
  [644, 64601], // Zekrom vs Kyurem Black
];

const VALID_STATS = new Set<string>(["atk", "def", "spa", "spd", "spe"]);

/** Convert in-game Pokéblock taste level (0..25) to stat percentage (0..20). */
export function tasteLevelToPct(v: number): number {
  const t = Math.min(Math.max(Number(v) || 0, 0), 25) / 25;
  const eff = 0.2 * (0.6 * (1 - (1 - t) * (1 - t)) + 0.4 * t);
  return Math.round(eff * 1000) / 10;
}

/** Unpack Poke'Catch SaveWire (fmt: 2) save format if needed. */
export function unpackSaveWire(raw: Record<string, unknown>): Record<string, unknown> {
  const mz = raw.mz as { m?: unknown[]; r?: string[]; w?: string[] } | undefined;
  if (raw.fmt !== 2 || !mz || !Array.isArray(mz.m)) return raw;
  const regs = Array.isArray(mz.r) ? mz.r : [];
  const wheres = Array.isArray(mz.w) ? mz.w : [];
  const mons = mz.m.map((entry) => {
    if (!Array.isArray(entry)) return entry;
    const m: Record<string, unknown> = { shiny: false };
    if (entry[0] != null) m.uid = entry[0];
    if (entry[1] != null) m.id = entry[1];
    if (entry[2] != null) m.level = entry[2];
    if (entry[3] != null) m.xp = entry[3];
    if (entry[4] != null && regs[entry[4] as number] !== undefined) m.reg = regs[entry[4] as number];
    if (entry[5] != null && wheres[entry[5] as number] !== undefined) m.where = wheres[entry[5] as number];
    if (entry[7] && typeof entry[7] === "object" && !Array.isArray(entry[7])) {
      for (const [k, v] of Object.entries(entry[7] as Record<string, unknown>)) {
        if (k !== "__proto__" && k !== "constructor" && k !== "prototype") m[k] = v;
      }
    }
    return m;
  });
  return { ...raw, mons };
}

function normalizeMon(raw: unknown, fallbackSource: string, validIds?: Set<number>): BoxMon | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const m = raw as Record<string, unknown>;
  if (m.lent === true || m.source === "loan") return null;
  const id = Math.floor(Number(m.id ?? m.species ?? m.dexId));
  if (!Number.isInteger(id) || id <= 0) return null;
  if (validIds && !validIds.has(id)) return null;

  const uid =
    typeof m.uid === "string" && m.uid
      ? m.uid
      : typeof m.key === "string" && m.key
      ? m.key
      : id + "-" + Math.random().toString(36).slice(2, 9);
  const level = Math.max(1, Math.min(100, Math.floor(Number(m.level ?? m.lv ?? 1) || 1)));
  const rank = Math.max(0, Math.min(5, Math.floor(Number(m.rank ?? 0) || 0)));
  const shiny = NO_SHINY_IDS.has(id) ? false : Boolean(m.shiny);

  const out: BoxMon = {
    uid,
    id,
    level,
    rank,
    shiny,
    source: typeof m.source === "string" && m.source ? m.source : fallbackSource,
  };

  // Support both in-game taste object { h, up } and flat taste strings
  if (m.taste && typeof m.taste === "object" && !Array.isArray(m.taste)) {
    const t = m.taste as Record<string, unknown>;
    if (typeof t.h === "string" && VALID_STATS.has(t.h)) {
      const up: Record<string, number> = {};
      if (t.up && typeof t.up === "object") {
        for (const [k, v] of Object.entries(t.up as Record<string, unknown>)) {
          if (VALID_STATS.has(k) && Number(v) > 0) up[k] = Number(v);
        }
      }
      out.taste = { h: t.h, up };
    }
  } else if (typeof m.taste === "string" && VALID_STATS.has(m.taste)) {
    const pen = typeof m.penalty === "string" && VALID_STATS.has(m.penalty) && m.penalty !== m.taste ? m.penalty : "";
    if (pen) out.taste = { h: pen, up: { [m.taste]: 25 } };
  }

  if (Array.isArray(m.ban)) {
    const bans = m.ban.filter((x): x is string => typeof x === "string" && x.length > 0);
    if (bans.length) out.ban = bans;
  }

  const sb = Number(m.shinyBonus ?? m.sb);
  if (Number.isFinite(sb) && sb >= 0 && sb <= 20) {
    out.shinyBonus = Math.round(sb / 2) * 2;
  }

  return out;
}

/**
 * Parse a JSON string from:
 * 1) pcsim-box v1 export
 * 2) reference guide pokecatch-box.json export
 * 3) raw gachamon-save-v1 (plain or SaveWire fmt: 2)
 */
export function parseBoxInput(text: string, validIds?: Set<number>): { box: StoredBox; skipped: number; detectedFormat: string } {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("Paste or select a pokecatch-box.json file first.");
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error("Invalid JSON. Make sure you selected the pokecatch-box.json file.");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Expected a JSON object containing a mons array.");
  }

  const rawObj = unpackSaveWire(parsed as Record<string, unknown>);
  const detectedFormat =
    rawObj.format === "pcsim-box"
      ? "pcsim-box v" + String(rawObj.version ?? 1)
      : rawObj.bookmarkVersion !== undefined || rawObj.ownedOnly !== undefined
      ? "pokecatch-box.json (guide export)"
      : rawObj.v !== undefined || rawObj.fmt !== undefined
      ? "raw gachamon-save-v1"
      : "pokecatch-box.json";

  const teamSet = new Set<string>(Array.isArray(rawObj.team) ? (rawObj.team as string[]) : []);
  const seen = new Set<string>();
  const mons: BoxMon[] = [];
  let skipped = 0;

  function addEntry(entry: unknown, fallbackSource: string) {
    const mon = normalizeMon(entry, fallbackSource, validIds);
    if (!mon) {
      skipped++;
      return;
    }
    if (seen.has(mon.uid)) return;
    seen.add(mon.uid);
    mons.push(mon);
  }

  if (Array.isArray(rawObj.mons)) {
    for (const entry of rawObj.mons) {
      const uid = entry && typeof entry === "object" ? (entry as Record<string, unknown>).uid : undefined;
      addEntry(entry, typeof uid === "string" && teamSet.has(uid) ? "team" : "box");
    }
  }
  // If raw save also has Day Care / Underground mons
  const pension = rawObj.pension as { mons?: { mon?: unknown }[] } | undefined;
  if (pension && Array.isArray(pension.mons)) {
    for (const p of pension.mons) {
      if (p && p.mon) addEntry(p.mon, "pension");
    }
  }
  const under = rawObj.under as { slots?: { mons?: unknown[] }[] } | undefined;
  if (under && Array.isArray(under.slots)) {
    for (const sl of under.slots) {
      if (sl && Array.isArray(sl.mons)) {
        for (const m of sl.mons) addEntry(m, "under");
      }
    }
  }

  if (!mons.length) {
    throw new Error("No valid Pokémon found in this file.");
  }

  return {
    box: {
      format: "pcsim-box",
      version: 1,
      game: typeof rawObj.game === "string" ? rawObj.game : "0.6.41",
      exportedAt: typeof rawObj.exportedAt === "string" ? rawObj.exportedAt : undefined,
      importedAt: new Date().toISOString(),
      mons,
    },
    skipped,
    detectedFormat,
  };
}

export function loadStoredBox(): StoredBox | null {
  try {
    const raw = window.localStorage.getItem(BOX_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredBox;
    if (!parsed || !Array.isArray(parsed.mons) || !parsed.mons.length) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredBox(box: StoredBox | null): void {
  try {
    if (!box) window.localStorage.removeItem(BOX_STORAGE_KEY);
    else window.localStorage.setItem(BOX_STORAGE_KEY, JSON.stringify(box));
  } catch {
    // Ignore storage quota / sandbox errors
  }
}

/** Convert an imported BoxMon to a simulator Member. */
export function monToMember(mon: BoxMon): SimMember {
  let taste = "";
  let tastePct = 20;
  let penalty = "";
  const penaltyPct = 20;

  if (mon.taste && VALID_STATS.has(mon.taste.h)) {
    const ups = Object.entries(mon.taste.up || {})
      .filter(([k, v]) => VALID_STATS.has(k) && k !== mon.taste!.h && Number(v) > 0)
      .sort((a, b) => Number(b[1]) - Number(a[1]));
    if (ups.length > 0) {
      taste = ups[0][0];
      tastePct = tasteLevelToPct(Number(ups[0][1]));
      penalty = mon.taste.h;
    }
  }

  const shiny = NO_SHINY_IDS.has(mon.id) ? false : Boolean(mon.shiny);
  const shinyBonus = shiny && typeof mon.shinyBonus === "number" ? Math.max(0, Math.min(20, Math.round(mon.shinyBonus / 2) * 2)) : 0;

  return {
    id: mon.id,
    level: Math.max(1, Math.min(100, Math.floor(mon.level))),
    rank: Math.max(0, Math.min(5, Math.floor(mon.rank))),
    shiny,
    shinyBonus,
    taste,
    tastePct,
    penalty,
    penaltyPct,
    ban: Array.isArray(mon.ban) ? mon.ban.slice() : [],
  };
}

/** Exact engine rule check (matches engine I0). */
export function isStrictEliteMode(simMode: string): boolean {
  return simMode === "elite" || simMode === "league" || simMode === "chroma" || simMode === "mega";
}

function familyKey(mon: { id: number; shiny: boolean }, strict: boolean): string {
  const single = MEGA_IDS.has(mon.id) ? "mega" : SINGLE_FAMILIES[mon.id] !== undefined ? String(SINGLE_FAMILIES[mon.id]) : null;
  if (single !== null) return single;
  if (strict) return "sp:" + mon.id;
  return (mon.shiny ? "shiny:" : "mon:") + mon.id;
}

export function validateTeamForMode(
  team: { uid?: string; id: number; shiny: boolean }[],
  simMode: string,
  dexMap: Map<number, DexInfo>
): string | null {
  const strict = isStrictEliteMode(simMode);
  const seenUid = new Set<string>();
  const seenFam = new Set<string>();
  let legends = 0;

  for (let i = 0; i < team.length; i++) {
    const m = team[i];
    if (m.uid !== undefined) {
      if (seenUid.has(m.uid)) return "DUPLICATE_INDIVIDUAL";
      seenUid.add(m.uid);
    }
    const fam = familyKey(m, strict);
    if (seenFam.has(fam)) return fam === "mega" ? "MEGA_LIMIT" : "DUPLICATE_FAMILY";
    seenFam.add(fam);
    for (let j = 0; j < i; j++) {
      const prev = team[j];
      for (const [a, b] of APART_PAIRS) {
        if ((prev.id === a && m.id === b) || (prev.id === b && m.id === a)) return "TEAM_APART";
      }
    }
    const info = dexMap.get(m.id);
    if (strict && info && (info.legendary || info.mythical)) {
      if (++legends > 1) return "LEGEND_LIMIT";
    }
  }
  return null;
}

function typeMult(atkType: string, defTypes: string[], chart: Record<string, Record<string, number>>): number {
  const row = chart[atkType];
  if (!row) return 1;
  let m = 1;
  for (const dt of defTypes) {
    if (row[dt] !== undefined) m *= row[dt];
  }
  return m;
}

/** Heuristic score for prefiltering owned Pokémon against a boss's types. */
function scoreCandidate(
  mon: BoxMon,
  dexMap: Map<number, DexInfo>,
  sim: SimApiLike,
  bossTypes: string[],
  chart: Record<string, Record<string, number>>
): number {
  const info = dexMap.get(mon.id);
  const stats = sim.data.stats[String(mon.id)];
  if (!info || !stats) return -1;

  // Stat scaling matching the game: level, rank (+15%/rank), shiny (+10%)
  const rankMult = Math.pow(1.15, mon.rank);
  const shinyMult = mon.shiny ? 1.1 + (mon.shinyBonus || 0) / 100 : 1;
  const lvScale = mon.level / 100;
  const powerBase = info.bst * lvScale * rankMult * shinyMult;

  if (!bossTypes.length) return powerBase;

  // Offensive matchup: best effective move power learned by mon's level (respecting ban)
  const bans = new Set(mon.ban || []);
  let bestMoveScore = 0;
  for (const [lv, mvKey] of stats.learn || []) {
    if (lv > mon.level || bans.has(mvKey)) continue;
    const mv = sim.data.moves[mvKey];
    if (!mv || !mv.power) continue;
    const stab = stats.types.includes(mv.type) ? 1.5 : 1;
    const eff = typeMult(mv.type, bossTypes, chart);
    const statBias = mv.cat === "phys" ? stats.base.atk : stats.base.spa;
    const s = mv.power * stab * eff * (0.5 + statBias / 200);
    if (s > bestMoveScore) bestMoveScore = s;
  }

  // Defensive matchup: average resistance against boss STAB types
  let defTaken = 0;
  for (const bt of bossTypes) defTaken += typeMult(bt, stats.types, chart);
  const avgTaken = bossTypes.length ? defTaken / bossTypes.length : 1;
  const defMult = avgTaken === 0 ? 1.65 : avgTaken <= 0.5 ? 1.35 : avgTaken >= 2 ? 0.65 : 1;

  const offMult = 0.6 + Math.min(2.4, bestMoveScore / 130);
  return powerBase * offMult * defMult;
}

function metricOf(res: Record<string, unknown>, simMode: string): number {
  if (simMode === "worldboss") {
    const d = res.damage as number[] | undefined;
    const wr = typeof res.rate === "number" ? res.rate : 0;
    return wr * 1e9 + (d && d.length ? d[1] || 0 : 0);
  }
  if (simMode === "tower" || simMode === "candy" || simMode === "underground") {
    const depth = res.depth as { median?: number; mean?: number } | undefined;
    return (depth?.median ?? 0) * 1000 + (depth?.mean ?? 0);
  }
  return typeof res.rate === "number" ? res.rate : 0;
}

function teamKey(uids: string[]): string {
  return uids.slice().sort().join("|");
}

function yieldFrame(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * Chunked async beam-search Team Builder.
 * 1) Prefilters owned box by level/rank/BST/type matchup (preserving best Mega & Legendary candidates).
 * 2) Generates diverse valid seed teams following exact engine rules.
 * 3) Runs short Monte Carlo (40 runs) on seeds + 2 rounds of 1-slot swap beam search (60 runs).
 * 4) Runs final verification (finalRuns, default 1000) on the top 3 distinct teams.
 */
export async function buildBestTeams(opts: {
  box: BoxMon[];
  baseReq: Record<string, unknown>;
  simMode: string;
  teamLimit: number;
  bossTypes: string[];
  dexMap: Map<number, DexInfo>;
  chart: Record<string, Record<string, number>>;
  sim: SimApiLike;
  finalRuns?: number;
  seed?: number;
  onProgress?: (p: TeamBuilderProgress) => void;
  shouldCancel?: () => boolean;
}): Promise<TeamBuilderResult[]> {
  const {
    box,
    baseReq,
    simMode,
    teamLimit,
    bossTypes,
    dexMap,
    chart,
    sim,
    finalRuns = 1000,
    seed = 2026,
    onProgress,
    shouldCancel,
  } = opts;

  const strict = isStrictEliteMode(simMode);

  // Step 1: Score all owned mons & deduplicate by (familyKey) keeping the strongest instance per slot
  const scored = box
    .map((mon) => ({ mon, score: scoreCandidate(mon, dexMap, sim, bossTypes, chart) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  if (!scored.length) throw new Error("None of your imported Pokémon matched the simulator Pokédex.");

  // Keep top candidates: ensure we keep top regulars, top megas (up to 4), and top legendaries (up to 4)
  const pool: BoxMon[] = [];
  const seenKey = new Set<string>();
  let megaCount = 0;
  let legCount = 0;

  for (const { mon } of scored) {
    const isMega = MEGA_IDS.has(mon.id);
    const info = dexMap.get(mon.id);
    const isLeg = Boolean(info && (info.legendary || info.mythical));
    const dedupeKey = isMega
      ? "mega:" + mon.id
      : strict
      ? "sp:" + mon.id
      : (mon.shiny ? "sh:" : "nm:") + mon.id;
    if (seenKey.has(dedupeKey)) continue;

    if (isMega) {
      if (megaCount >= 4) continue;
      megaCount++;
    } else if (isLeg && strict) {
      if (legCount >= 4) continue;
      legCount++;
    }
    seenKey.add(dedupeKey);
    pool.push(mon);
    if (pool.length >= Math.max(22, teamLimit * 3)) break;
  }

  // Helper to greedily fill a valid team up to teamLimit starting from initial picks
  function fillGreedy(start: BoxMon[], order: BoxMon[]): BoxMon[] {
    const team = start.slice();
    for (const cand of order) {
      if (team.length >= teamLimit) break;
      if (team.some((x) => x.uid === cand.uid)) continue;
      const next = [...team, cand];
      if (validateTeamForMode(next, simMode, dexMap) === null) team.push(cand);
    }
    return team;
  }

  // Step 2: Generate diverse seed teams
  const seedTeams: BoxMon[][] = [];
  const seenTeamKeys = new Set<string>();
  function pushTeam(t: BoxMon[]) {
    if (!t.length) return;
    if (validateTeamForMode(t, simMode, dexMap) !== null) return;
    const k = teamKey(t.map((m) => m.uid));
    if (seenTeamKeys.has(k)) return;
    seenTeamKeys.add(k);
    seedTeams.push(t);
  }

  // Seed 1: Pure heuristic top team
  pushTeam(fillGreedy([], pool));

  // Seed 2: Pure BST/rank/level order (ignores type heuristic in case boss has neutral/mixed coverage)
  const rawPowerOrder = pool.slice().sort((a, b) => {
    const pa = (dexMap.get(a.id)?.bst || 0) * (a.level / 100) * Math.pow(1.15, a.rank) * (a.shiny ? 1.1 : 1);
    const pb = (dexMap.get(b.id)?.bst || 0) * (b.level / 100) * Math.pow(1.15, b.rank) * (b.shiny ? 1.1 : 1);
    return pb - pa;
  });
  pushTeam(fillGreedy([], rawPowerOrder));

  // Seed 3..N: Anchor each top Mega and top Legendary individually
  const megas = pool.filter((m) => MEGA_IDS.has(m.id)).slice(0, 3);
  const legs = pool.filter((m) => {
    const info = dexMap.get(m.id);
    return info && (info.legendary || info.mythical) && !MEGA_IDS.has(m.id);
  }).slice(0, 3);

  for (const m of megas) pushTeam(fillGreedy([m], pool));
  for (const l of legs) pushTeam(fillGreedy([l], pool));
  for (const m of megas.slice(0, 2)) {
    for (const l of legs.slice(0, 2)) {
      if (validateTeamForMode([m, l], simMode, dexMap) === null) pushTeam(fillGreedy([m, l], pool));
    }
  }
  // Seed without any Mega/Legendary (in case non-legendary counters dominate)
  const nonSpecial = pool.filter((m) => !MEGA_IDS.has(m.id) && !(dexMap.get(m.id)?.legendary || dexMap.get(m.id)?.mythical));
  if (nonSpecial.length) pushTeam(fillGreedy([], nonSpecial));

  if (!seedTeams.length) {
    throw new Error("Could not form a valid team for this mode from your imported box.");
  }

  type EvalEntry = { mons: BoxMon[]; members: SimMember[]; score: number; rate: number; raw: Record<string, unknown> };
  const evaluated = new Map<string, EvalEntry>();

  function evalTeam(mons: BoxMon[], runs: number, runSeed: number): EvalEntry {
    const members = mons.map(monToMember);
    const req = { ...baseReq, team: members, runs, seed: runSeed };
    const raw = sim.run(req);
    const score = metricOf(raw, simMode);
    const rate = typeof raw.rate === "number" ? raw.rate : 0;
    return { mons, members, score, rate, raw };
  }

  const isMultiFloor = simMode === "tower" || simMode === "candy" || simMode === "underground";
  const fastRuns = 100;
  const beamRuns = 100;
  const effectiveFinalRuns = isMultiFloor ? 100 : ([100, 1000, 10000].includes(finalRuns) ? finalRuns : 1000);
  const maxRounds = isMultiFloor ? 1 : 2;
  const maxNeighbors = isMultiFloor ? 6 : 16;
  const maxSeeds = isMultiFloor ? 4 : seedTeams.length;
  let bestRate = 0;

  // Phase 1: Evaluate seed teams
  const activeSeeds = seedTeams.slice(0, maxSeeds);
  for (let i = 0; i < activeSeeds.length; i++) {
    if (shouldCancel?.()) return [];
    const t = activeSeeds[i];
    const k = teamKey(t.map((m) => m.uid));
    try {
      const ev = evalTeam(t, fastRuns, seed);
      evaluated.set(k, ev);
      if (ev.rate > bestRate) bestRate = ev.rate;
    } catch {
      // Skip any team rejected by an obscure mode rule
    }
    onProgress?.({ phase: "Testing seed teams", done: i + 1, total: activeSeeds.length, bestRate });
    if (i % 2 === 1) await yieldFrame();
  }

  // Phase 2: Beam search (2 rounds of 1-slot swaps on top 4 teams)
  const swapPool = pool.slice(0, Math.min(pool.length, 16));
  for (let round = 0; round < maxRounds; round++) {
    if (shouldCancel?.()) return [];
    const topBeam = [...evaluated.values()].sort((a, b) => b.score - a.score).slice(0, 4);
    const neighbors: BoxMon[][] = [];

    for (const entry of topBeam) {
      for (let slot = 0; slot < entry.mons.length; slot++) {
        for (const cand of swapPool) {
          if (entry.mons.some((m) => m.uid === cand.uid)) continue;
          const next = entry.mons.slice();
          next[slot] = cand;
          if (validateTeamForMode(next, simMode, dexMap) !== null) continue;
          const k = teamKey(next.map((m) => m.uid));
          if (evaluated.has(k)) continue;
          evaluated.set(k, { mons: next, members: [], score: -1, rate: 0, raw: {} });
          neighbors.push(next);
          if (neighbors.length >= maxNeighbors) break;
        }
        if (neighbors.length >= maxNeighbors) break;
      }
      if (neighbors.length >= maxNeighbors) break;
    }

    for (let i = 0; i < neighbors.length; i++) {
      if (shouldCancel?.()) return [];
      const t = neighbors[i];
      const k = teamKey(t.map((m) => m.uid));
      try {
        const ev = evalTeam(t, round === 0 ? fastRuns : beamRuns, seed + round + 1);
        evaluated.set(k, ev);
        if (ev.rate > bestRate) bestRate = ev.rate;
      } catch {
        evaluated.delete(k);
      }
      onProgress?.({
        phase: round === 0 ? "Refining teams (round 1)" : "Refining teams (round 2)",
        done: i + 1,
        total: neighbors.length,
        bestRate,
      });
      if (i % 2 === 1) await yieldFrame();
    }
  }

  // Phase 3: Final verification (finalRuns) on top 3 distinct teams
  const finalists = [...evaluated.values()]
    .filter((e) => e.score >= 0 && e.members.length > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const results: TeamBuilderResult[] = [];
  for (let i = 0; i < finalists.length; i++) {
    if (shouldCancel?.()) return [];
    const f = finalists[i];
    onProgress?.({ phase: "Verifying top " + finalists.length + " teams (" + effectiveFinalRuns + " runs)", done: i, total: finalists.length, bestRate });
    await yieldFrame();
    const verified = evalTeam(f.mons, effectiveFinalRuns, seed);
    if (verified.rate > bestRate) bestRate = verified.rate;
    const dmg = verified.raw.damage as number[] | undefined;
    const depth = verified.raw.depth as { median?: number } | undefined;
    results.push({
      team: verified.members,
      uids: f.mons.map((m) => m.uid),
      winRate: verified.rate,
      avgDamage: dmg && dmg.length ? dmg[1] : undefined,
      medianFloor: depth?.median,
      runs: effectiveFinalRuns,
      raw: verified.raw,
    });
    onProgress?.({ phase: "Verifying top " + finalists.length + " teams (" + effectiveFinalRuns + " runs)", done: i + 1, total: finalists.length, bestRate });
  }

  return results.sort((a, b) => metricOf(b.raw, simMode) - metricOf(a.raw, simMode));
}
