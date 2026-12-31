import { useEffect, useMemo, useState, type ReactNode } from "react";
import rawData from "./data.json";
import spriteMap from "./sprite-map.json";
import bossMetaRaw from "./boss-meta.json";
import { boot, bootSync } from "./engine";
import { applyTheme, persistTheme, readStoredTheme, resolveTheme, systemTheme, type Theme } from "./theme";
import type { BattleLogRow, DexEntry, Member, Named, PageData, SimApi } from "./types";

const DATA = rawData as PageData;
const SPRITES = spriteMap as Record<string, number>;
const BOSS_META = bossMetaRaw as Record<string, { weather: string; night: boolean }>;
const WEATHER_LABEL: Record<string, string> = {
  clear: "Clear",
  psyche: "Psychic Terrain",
  rain: "Rain",
  storm: "Storm",
  sun: "Sun",
  snow: "Snow",
  sand: "Sandstorm",
  fog: "Fog",
  breeze: "Breeze",
  gale: "Gale",
  ash: "Ash",
  blizzard: "Blizzard",
};

const PENALTY: Record<string, string> = { atk: "spa", spa: "atk", def: "spa", spd: "atk", spe: "atk" };
const TASTES = [
  { value: "", label: "No taste" },
  { value: "atk", label: "Spicy (Attack)" },
  { value: "spa", label: "Dry (Sp. Atk)" },
  { value: "def", label: "Sour (Defense)" },
  { value: "spd", label: "Bitter (Sp. Def)" },
  { value: "spe", label: "Sweet (Speed)" },
];
const MODES = [
  { value: "elite", label: "Elite Challenge" },
  { value: "mega", label: "Mega capture" },
  { value: "chapterRaid", label: "Chapter Mega" },
  { value: "bloc", label: "Pokéblock boss" },
  { value: "worldboss", label: "World shield" },
  { value: "worldCatch", label: "World capture" },
  { value: "chapter", label: "Region exploration" },
  { value: "league", label: "Elite League" },
  { value: "tower", label: "Battle Tower" },
  { value: "candy", label: "Candy Factory" },
  { value: "underground", label: "Underground" },
  { value: "duel", label: "Custom battle" },
  { value: "chroma", label: "Shiny Elite" },
  { value: "zone", label: "Normal capture" },
  { value: "roam", label: "Roaming capture" },
  { value: "gym", label: "Gym" },
  { value: "event", label: "Event legend" },
  { value: "raid", label: "Daily raid" },
];
const STAGES = [
  { value: "capture", label: "Normal capture" },
  { value: "1", label: "Elite I" },
  { value: "2", label: "Elite II" },
  { value: "3", label: "Elite III" },
  { value: "4", label: "Elite IV" },
  { value: "5", label: "Elite V" },
  { value: "shiny", label: "Shiny capture" },
];
const DEOXYS_FORMS = [
  { value: "386", label: "Normal" },
  { value: "38601", label: "Attack" },
  { value: "38602", label: "Defense" },
  { value: "38603", label: "Speed" },
];
const BOSS_BOARD_MODES = new Set(["elite", "chroma", "zone", "mega", "roam"]);

const TYPE_COLORS: Record<string, string> = {
  normal: "#9aa0aa",
  fire: "#e85d04",
  water: "#2b7de9",
  grass: "#3d9b4a",
  electric: "#d4a017",
  ice: "#4aa8c7",
  fighting: "#c2410c",
  poison: "#9333ea",
  ground: "#b08948",
  flying: "#6d8fd6",
  psychic: "#db2777",
  bug: "#6b8f1a",
  rock: "#a18b4a",
  ghost: "#6d5b9a",
  dragon: "#4f46e5",
  dark: "#44403c",
  steel: "#64748b",
  fairy: "#db6b9a",
};

function nameOf(id: number | null | undefined): string {
  if (id == null) return "—";
  return DATA.names[String(id)] || "#" + id;
}
function moveName(key: string | null): string {
  if (!key) return "—";
  return DATA.moves[key] || key;
}
function pct(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "—";
  return (n * 100).toFixed(1) + "%";
}
function num(n: number | null | undefined, d = 1): string {
  if (n == null || !Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, { maximumFractionDigits: d });
}

function blank(id: number): Member {
  return { id, level: 100, rank: 5, shiny: true, shinyBonus: 0, taste: "", tastePct: 20, penalty: "", penaltyPct: 20, ban: [] };
}

const EXAMPLE: Member[] = [
  { ...blank(249), taste: "atk", penalty: "spa" },
  { ...blank(442), taste: "atk", penalty: "spa" },
  { ...blank(73021), taste: "atk", penalty: "spa" },
  { ...blank(435), taste: "atk", penalty: "spa" },
  { ...blank(589), taste: "def", penalty: "spa" },
  { ...blank(103), taste: "spd", penalty: "atk" },
];

function teamLimit(mode: string): number {
  if (mode === "underground") return 3;
  if (mode === "raid") return 2;
  if (mode === "bloc") return 10;
  return 6;
}

function spriteId(id: number): number {
  return SPRITES[String(id)] || id;
}

function Sprite({ id, shiny, alt }: { id: number; shiny?: boolean; alt: string }) {
  const [step, setStep] = useState(0);
  useEffect(() => setStep(0), [id, shiny]);
  const sources = [
    `https://pokecatch-online.app/assets/pokemon/${shiny ? "shiny/" : ""}${id}.png`,
    `https://pokecatch-online.app/assets/pokemon/${id}.png`,
    `https://eeeeeeeedison.github.io/pokecatch-online-guide/sprites/pokemon/${spriteId(id)}.png`,
  ];
  if (step >= sources.length) {
    return <span className={"sprite fallback" + (shiny ? " shiny" : "")}>{alt.slice(0, 1)}</span>;
  }
  return (
    <img
      className={"sprite" + (shiny ? " shiny" : "")}
      src={sources[step]}
      alt={alt}
      onError={() => setStep((n) => n + 1)}
    />
  );
}

function captureModeFor(id: number): string {
  if (DATA.mega.some((row) => row.id === id)) return "mega";
  if (DATA.roam.some((row) => row.id === id)) return "roam";
  return "zone";
}

function bossMeta(id: number) {
  return BOSS_META[String(id)] || { weather: "clear", night: false };
}

function ModeIcon({ mode }: { mode: string }) {
  const paths: Record<string, string> = {
    elite: "M3 6l5 4 4-7 4 7 5-4-2 11H5z",
    mega: "M12 3a9 9 0 1 0 .1 0M8 12h8",
    chapterRaid: "M4 5h16v14H4zM8 9h8M8 13h5",
    bloc: "M12 3l8 4.5v9L12 21l-8-4.5v-9z",
    worldboss: "M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z",
    worldCatch: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v8M8 12h8",
    chapter: "M4 5h7v14H4zM13 5h7v14h-7z",
    league: "M7 4h10v4a5 5 0 0 1-10 0zM12 13v4M8 20h8",
    tower: "M6 20l2-9-2-3V4h4v3h4V4h4v4l-2 3 2 9z",
    candy: "M7 10l4-4 8 8-4 4z",
    underground: "M3 19l4-11 5-4 5 4 4 11z",
    duel: "M4 5l7 7-7 7M13 5l7 7-7 7",
  };
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[mode] || "M5 12h14"} />
    </svg>
  );
}

function TypePills({ types }: { types: string[] }) {
  return (
    <span className="types">
      {types.map((t) => (
        <span key={t} className="type" style={{ background: TYPE_COLORS[t] || "#64748b" }}>
          {t}
        </span>
      ))}
    </span>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export default function App() {
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof document === "undefined") return "light";
    const current = document.documentElement.getAttribute("data-theme");
    return current === "dark" || current === "light" ? current : resolveTheme();
  });
  const [sim, setSim] = useState<SimApi | null>(bootSync());
  const [bootError, setBootError] = useState("");
  const [topMode, setTopMode] = useState("elite");
  const [stage, setStage] = useState("shiny");
  const [mode, setMode] = useState("chroma");
  const [target, setTarget] = useState("71501");
  const [forme, setForme] = useState("");
  const [tier, setTier] = useState("5");
  const [bossOpen, setBossOpen] = useState(false);
  const [leagueTier, setLeagueTier] = useState("1");
  const [fromFloor, setFromFloor] = useState("1");
  const [date, setDate] = useState("2026-12-28");
  const [flavor, setFlavor] = useState("atk");
  const [damageGoal, setDamageGoal] = useState("100000");
  const [boost, setBoost] = useState("1");
  const [shieldType, setShieldType] = useState("");
  const [masterBall, setMasterBall] = useState(false);
  const [runs, setRuns] = useState("1000");
  const [seed, setSeed] = useState("2026");
  const [team, setTeam] = useState<Member[]>(EXAMPLE);
  const [enemies, setEnemies] = useState<Member[]>([blank(150)]);
  const [pick, setPick] = useState("");
  const [enemyPick, setEnemyPick] = useState("");
  const [dexQuery, setDexQuery] = useState("");
  const [dexId, setDexId] = useState(150);
  const [atkType, setAtkType] = useState("fire");
  const [error, setError] = useState("");
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [log, setLog] = useState<BattleLogRow[]>([]);
  const [sampleWin, setSampleWin] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [openMember, setOpenMember] = useState<number | null>(0);

  useEffect(() => {
    boot()
      .then(setSim)
      .catch((e) => setBootError(e instanceof Error ? e.message : "Simulator failed to start"));
  }, []);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (readStoredTheme()) return;
      const next = systemTheme();
      setTheme(next);
      applyTheme(next);
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    persistTheme(next);
    setTheme(next);
  }

  const options = useMemo(() => {
    const list = (rows: Named[]) => rows.map((r) => ({ value: String(r.id), label: r.name }));
    if (topMode === "elite") return list(DATA.elite);
    if (mode === "elite") return list(DATA.elite);
    if (mode === "chroma") return list(DATA.chroma);
    if (mode === "mega") return list(DATA.mega);
    if (mode === "chapterRaid") return DATA.chapterRaid.map((r) => ({ value: String(r.id), label: r.name + " · " + r.region }));
    if (mode === "zone") return list(DATA.zone);
    if (mode === "roam") return list(DATA.roam);
    if (mode === "league") return DATA.leagues.map((r) => ({ value: r, label: r[0].toUpperCase() + r.slice(1) }));
    if (mode === "gym") return DATA.gyms.map((g) => ({ value: String(g.id), label: g.name }));
    if (mode === "chapter") return DATA.chapters.map((c) => ({ value: String(c.id), label: c.id + ". " + c.name }));
    if (mode === "candy") return DATA.candy.map((t) => ({ value: t, label: t }));
    if (mode === "underground") return DATA.under.map((t) => ({ value: t, label: t }));
    if (mode === "bloc") return list(DATA.bloc);
    if (mode === "event") return list(DATA.events);
    if (mode === "raid") return DATA.raids.map((id) => ({ value: String(id), label: nameOf(id) }));
    if (mode === "worldboss" || mode === "worldCatch") return [{ value: "493", label: "Arceus" }];
    return [];
  }, [mode, topMode]);

  const matches = useMemo(() => {
    const q = pick.trim().toLowerCase();
    if (!q) return DATA.dex.slice(0, 8);
    return DATA.dex.filter((p) => p.name.toLowerCase().includes(q) || String(p.id) === q).slice(0, 8);
  }, [pick]);
  const enemyMatches = useMemo(() => {
    const q = enemyPick.trim().toLowerCase();
    if (!q) return [];
    return DATA.dex.filter((p) => p.name.toLowerCase().includes(q) || String(p.id) === q).slice(0, 8);
  }, [enemyPick]);
  const dexMatches = useMemo(() => {
    const q = dexQuery.trim().toLowerCase();
    const rows = !q ? DATA.dex.filter((p) => p.id === dexId) : DATA.dex.filter((p) => p.name.toLowerCase().includes(q) || String(p.id) === q);
    return rows.slice(0, 12);
  }, [dexQuery, dexId]);

  function applyStage(nextStage: string, bossId = target) {
    const id = Number(bossId);
    setStage(nextStage);
    setResult(null);
    setError("");
    if (nextStage === "capture") {
      const nextMode = captureModeFor(id);
      setMode(nextMode);
      setTier("0");
    } else if (nextStage === "shiny") {
      setMode("chroma");
      setTier("0");
    } else {
      setMode("elite");
      setTier(nextStage);
    }
  }

  function chooseBoss(next: string) {
    setTarget(next);
    setForme("");
    setBossOpen(false);
    setResult(null);
    if (topMode === "elite") applyStage(stage, next);
  }

  function changeMode(next: string) {
    setTopMode(next);
    setMode(next);
    setForme("");
    setBossOpen(false);
    setResult(null);
    setError("");
    if (next === "elite") {
      setTarget("150");
      applyStage("capture", "150");
      return;
    }
    const first = next === "elite" ? DATA.elite[0] : next === "chroma" ? DATA.chroma.find((x) => x.id === 71501) || DATA.chroma[0] : next === "mega" ? DATA.mega[0] : next === "zone" ? DATA.zone.find((x) => x.id === 150) || DATA.zone[0] : null;
    if (next === "league") setTarget("kanto");
    else if (next === "candy") setTarget("normal");
    else if (next === "underground") setTarget("flooded");
    else if (next === "worldboss" || next === "worldCatch") setTarget("493");
    else if (next === "gym" || next === "chapter") setTarget("1");
    else if (next === "chapterRaid") setTarget(String(DATA.chapterRaid[0].id));
    else if (next === "roam") setTarget(String(DATA.roam[0].id));
    else if (next === "bloc") setTarget(String(DATA.bloc[0].id));
    else if (next === "event") setTarget(String(DATA.events[0].id));
    else if (next === "raid") setTarget(String(DATA.raids[0]));
    else if (first) setTarget(String(first.id));
  }

  function updateMember(index: number, patch: Partial<Member>, enemy = false) {
    const src = enemy ? enemies : team;
    const next = src.map((m, i) => (i === index ? { ...m, ...patch } : m));
    if (enemy) setEnemies(next);
    else setTeam(next);
  }

  function buildRequest(): Record<string, unknown> | string {
    const n = Number(runs);
    const s = Number(seed);
    if (![100, 1000, 10000].includes(n)) return "Samples must be 100, 1,000, or 10,000.";
    if (!Number.isInteger(s) || s < 0 || s > 2147483647) return "Seed must be a whole number from 0 to 2147483647.";
    const limit = teamLimit(mode);
    const party = team.slice(0, limit);
    if (!party.length) return "Add at least one Pokémon.";
    for (const m of party) {
      if (m.level < 1 || m.level > 100) return "Levels must be from 1 to 100.";
      if (m.shiny && (m.shinyBonus < 0 || m.shinyBonus > 20 || m.shinyBonus % 2 !== 0)) return "Shiny Dex bonus must be 0–20% in steps of 2.";
    }
    const numeric = Number(target);
    const boardFight = topMode === "elite" || BOSS_BOARD_MODES.has(mode);
    const metaId = forme ? Number(forme) : Number(target);
    const fightNight = boardFight ? bossMeta(Number.isFinite(metaId) ? metaId : 150).night : false;
    const base: Record<string, unknown> = { night: fightNight, runs: n, seed: s, team: party };
    const formeId = forme ? Number(forme) : 0;
    const withForme = (req: Record<string, unknown>) => (formeId ? { ...req, forme: formeId } : req);
    if (mode === "elite") return withForme({ ...base, mode: "elite", tier: Number(tier), target: numeric });
    if (mode === "chroma") return withForme({ ...base, mode: "elite", encounter: "chroma", tier: 0, target: numeric });
    if (mode === "mega") return { ...base, mode: "mega", tier: 1, target: numeric };
    if (mode === "chapterRaid") return { ...base, mode: "elite", encounter: "chapterRaid", tier: 0, target: numeric };
    if (mode === "zone") return withForme({ ...base, mode: "zone", tier: 0, target: numeric });
    if (mode === "roam") return { ...base, mode: "roam", target: numeric, masterBall };
    if (mode === "league") return { ...base, mode: "elite", encounter: "league", tier: Number(leagueTier), target };
    if (mode === "gym") return { ...base, mode: "gym", target: numeric };
    if (mode === "chapter") return { ...base, mode: "chapter", target: numeric };
    if (mode === "tower") return { ...base, mode: "tower", target: "normal", fromFloor: Number(fromFloor), date };
    if (mode === "candy") return { ...base, mode: "candy", target, fromFloor: Number(fromFloor), date };
    if (mode === "underground") return { ...base, mode: "underground", target, fromFloor: Number(fromFloor) };
    if (mode === "bloc") return { ...base, mode: "bloc", target: numeric, flavor };
    if (mode === "worldboss") {
      const goal = Number(damageGoal);
      if (!Number.isFinite(goal) || goal < 1) return "Enter a damage goal.";
      const req: Record<string, unknown> = { ...base, mode: "worldboss", target: 493, targetDmg: goal, boost: Number(boost) };
      if (shieldType) req.shieldType = shieldType;
      return req;
    }
    if (mode === "worldCatch") return { ...base, mode: "worldCatch", target: 493 };
    if (mode === "event") return { ...base, mode: "event", target: numeric };
    if (mode === "raid") return { ...base, mode: "raid", target: numeric };
    if (mode === "duel") {
      if (!enemies.length) return "Add an opponent.";
      return { ...base, mode: "duel", target: enemies[0].id, enemies };
    }
    return "Unknown mode.";
  }

  function simulate() {
    setBusy(true);
    setError("");
    window.setTimeout(() => {
      try {
        const req = buildRequest();
        if (typeof req === "string") {
          setError(req);
          setBusy(false);
          return;
        }
        const api = sim || bootSync();
        if (!api) {
          setError("Simulator is still loading.");
          setBusy(false);
          return;
        }
        const out = api.run(req);
        setResult(out);
        const sampleSeed = Number(seed);
        const sample = api.sample(req, sampleSeed, 0);
        setLog(sample.log.slice(0, 80));
        setSampleWin(Boolean(sample.res.win));
      } catch (e) {
        setError(e instanceof Error ? e.message : "Simulation failed. Check the party and battle settings.");
        setResult(null);
      }
      setBusy(false);
    }, 20);
  }

  const limit = teamLimit(mode);
  const damage = result && Array.isArray(result.damage) ? (result.damage as number[]) : [];
  const nRuns = result && typeof result.n === "number" ? result.n : 0;
  const depth = result && result.depth && typeof result.depth === "object" ? (result.depth as Record<string, number>) : null;
  const interval = result && Array.isArray(result.interval) ? (result.interval as number[]) : null;

  const dex = DATA.dex.find((p) => p.id === dexId) || DATA.dex[0];
  const simStats = sim?.data.stats[String(dex.id)] || null;

  const chartRow = DATA.types.map((def) => {
    const v = DATA.chart[atkType] && DATA.chart[atkType][def] != null ? DATA.chart[atkType][def] : 1;
    return v;
  });

  const opponentLabel =
    mode === "duel"
      ? enemies.map((m) => nameOf(m.id)).join(", ") || "Custom opponent"
      : options.find((o) => o.value === target)?.label || target;
  const lead = team[0];
  const foeId = mode === "duel" ? enemies[0]?.id : Number(forme || target) || (mode === "worldboss" || mode === "worldCatch" ? 493 : 150);
  const rateLabel = mode === "tower" || mode === "candy" || mode === "underground" || mode === "bloc" ? "Clear rate" : "Win rate";
  const modeLabel = MODES.find((m) => m.value === topMode)?.label || mode;
  const stageLabel = topMode === "elite" ? STAGES.find((s) => s.value === stage)?.label || stage : MODES.find((m) => m.value === mode)?.label || mode;
  const bossTypes = DATA.dex.find((p) => p.id === foeId)?.types || DATA.dex.find((p) => p.id === Number(target))?.types || [];
  const meta = bossMeta(Number(forme || target) || 150);
  const weatherLabel = WEATHER_LABEL[meta.weather] || meta.weather;
  const bossChoices = topMode === "elite" ? DATA.elite.map((r) => ({ value: String(r.id), label: r.name })) : options;
  const showBoard = topMode === "elite" || BOSS_BOARD_MODES.has(topMode);

  return (
    <div className="page">
      <header className="hero">
        <div>
          <p className="eyebrow">Poke'Catch · live game 0.6.401</p>
          <h1>Win Rate Simulator</h1>
          <p className="lede">
            Monte Carlo win rates for{" "}
            <a href="https://pokecatch-online.app" target="_blank" rel="noreferrer">
              Poke'Catch
            </a>
            , using the live game's battle engine data from version 0.6.401. Layout follows the guide's win-rate tool; the
            numbers come from the current game.
          </p>
        </div>
        <div className="hero-meta">
          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            aria-pressed={theme === "dark"}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? "Light mode" : "Dark mode"}
          </button>
          <span>Base data 0.6.342</span>
          <span>Live updates 0.6.401</span>
        </div>
      </header>

      {bootError ? <div className="callout warn">{bootError}</div> : null}

      <section className="mode-board" aria-label="Battle modes">
        <div className="mode-grid" role="tablist">
          {MODES.map((m) => (
            <button
              key={m.value}
              type="button"
              role="tab"
              aria-pressed={topMode === m.value}
              className={topMode === m.value ? "on" : ""}
              onClick={() => changeMode(m.value)}
            >
              <ModeIcon mode={m.value} />
              {m.label}
            </button>
          ))}
        </div>
      </section>

      {showBoard ? (
        <section className="boss-banner">
          <div className="boss-copy">
            <p className="boss-kicker">
              {modeLabel} · {stageLabel}
            </p>
            <div className="boss-title">
              <h2>{forme ? nameOf(Number(forme)) : opponentLabel}</h2>
              <span className="version-badge">v0.6.401</span>
            </div>
            <div className="boss-chips">
              <span>Lv.100</span>
              {bossTypes.map((type) => (
                <span key={type} className="type" style={{ background: TYPE_COLORS[type] || "#64748b" }}>
                  {type}
                </span>
              ))}
            </div>
            <div className="boss-pick">
              <button type="button" className="choose-boss" onClick={() => setBossOpen((v) => !v)}>
                Choose boss ▾
              </button>
              {bossOpen ? (
                <select
                  aria-label="Choose boss"
                  value={bossChoices.some((o) => o.value === target) ? target : bossChoices[0]?.value || target}
                  onChange={(e) => chooseBoss(e.target.value)}
                >
                  {bossChoices.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              ) : null}
            </div>
            {Number(target) === 386 || forme ? (
              <div className="form-row">
                {DEOXYS_FORMS.map((form) => (
                  <button
                    key={form.value}
                    type="button"
                    className={((forme || "386") === form.value ? "on" : "")}
                    onClick={() => {
                      setForme(form.value === "386" ? "" : form.value);
                      setResult(null);
                    }}
                  >
                    {form.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <div className="vs-scene">
            <div className="vs-pad">
              {lead ? <Sprite id={lead.id} shiny={lead.shiny} alt={nameOf(lead.id)} /> : <span className="sprite fallback">?</span>}
            </div>
            <b>VS</b>
            <div className="vs-pad">
              {Number.isFinite(foeId) ? <Sprite id={foeId} shiny={mode === "chroma" || stage === "shiny"} alt={opponentLabel} /> : null}
            </div>
          </div>
          {topMode === "elite" ? (
            <div className="stage-row" role="tablist" aria-label="Stage">
              {STAGES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  role="tab"
                  aria-pressed={stage === s.value}
                  className={stage === s.value ? "on" : ""}
                  onClick={() => applyStage(s.value)}
                >
                  {s.label}
                </button>
              ))}
            </div>
          ) : null}
          <p className="status-line">
            <span>{meta.night ? "Fixed night" : "Fixed day"}</span>
            <span>{weatherLabel}</span>
          </p>
        </section>
      ) : (
        <section className="card">
          <div className="section-head">
            <h2>{modeLabel}</h2>
            <p>Set this mode’s encounter, then run the simulation.</p>
          </div>
          <div className="grid cols-3">
            {mode !== "duel" ? (
              <Field label="Opponent">
                <select
                  value={options.some((o) => o.value === target) ? target : options[0] ? options[0].value : target}
                  onChange={(e) => setTarget(e.target.value)}
                >
                  {(options.length ? options : [{ value: target, label: target }]).map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Field>
            ) : (
              <p className="muted">Custom battle uses the opponent team below.</p>
            )}
            {mode === "league" ? (
              <Field label="League tier">
                <select value={leagueTier} onChange={(e) => setLeagueTier(e.target.value)}>
                  <option value="0">Normal league</option>
                  <option value="1">Elite league</option>
                </select>
              </Field>
            ) : null}
            {mode === "tower" || mode === "candy" || mode === "underground" ? (
              <Field label="Start floor">
                <input type="number" value={fromFloor} onChange={(e) => setFromFloor(e.target.value)} />
              </Field>
            ) : null}
            {mode === "tower" || mode === "candy" ? (
              <Field label="Date (UTC)">
                <input value={date} onChange={(e) => setDate(e.target.value)} />
              </Field>
            ) : null}
            {mode === "bloc" ? (
              <Field label="Taste">
                <select value={flavor} onChange={(e) => setFlavor(e.target.value)}>
                  <option value="all">Weekend · All</option>
                  {TASTES.filter((t) => t.value).map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
            {mode === "worldboss" ? (
              <Field label="Damage goal">
                <input type="number" value={damageGoal} onChange={(e) => setDamageGoal(e.target.value)} />
              </Field>
            ) : null}
            {mode === "worldboss" ? (
              <Field label="Boost">
                <select value={boost} onChange={(e) => setBoost(e.target.value)}>
                  <option value="1">No boost</option>
                  <option value="1.5">1.5×</option>
                  <option value="2">2×</option>
                </select>
              </Field>
            ) : null}
            {mode === "worldboss" ? (
              <Field label="Shield type">
                <select value={shieldType} onChange={(e) => setShieldType(e.target.value)}>
                  <option value="">None</option>
                  {DATA.types.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
          </div>
          {mode === "roam" ? (
            <label className="switch">
              <input type="checkbox" checked={masterBall} onChange={(e) => setMasterBall(e.target.checked)} />
              Master Ball available
            </label>
          ) : null}
        </section>
      )}

      <section className="party-panel">
        <div className="party-head">
          <h2>
            Party {Math.min(team.length, limit)} / {limit}
          </h2>
          <div className="party-actions">
            <button type="button" className="btn" onClick={() => setTeam(EXAMPLE)}>
              Load example
            </button>
            <button type="button" className="btn ghost" onClick={() => setTeam([])}>
              Clear party
            </button>
          </div>
        </div>
        <div className="party-grid">
          {Array.from({ length: Math.max(limit, team.length) }, (_, index) => {
            const m = team[index];
            if (!m) {
              return (
                <div key={"empty-" + index} className="party-card empty">
                  <span className="party-slot">{index + 1}</span>
                  <span>Empty</span>
                </div>
              );
            }
            return (
              <button
                key={index}
                type="button"
                className={"party-card" + (openMember === index ? " on" : "") + (index >= limit ? " reserve" : "")}
                onClick={() => setOpenMember(openMember === index ? null : index)}
              >
                <span className="party-slot">{index + 1}</span>
                <span className="rank-badge">{m.rank === 0 ? "R0" : "R" + m.rank}</span>
                <Sprite id={m.id} shiny={m.shiny} alt={nameOf(m.id)} />
                <strong>{nameOf(m.id)}</strong>
                <span>Lv.{m.level}</span>
                <span>{m.taste ? TASTES.find((t) => t.value === m.taste)?.label || m.taste : "No taste"}</span>
              </button>
            );
          })}
        </div>
        <div className="grid cols-3">
          <Field label="Find Pokémon">
            <input value={pick} onChange={(e) => setPick(e.target.value)} placeholder="Name or Pokédex number" />
          </Field>
        </div>
        {matches.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Pokémon</th>
                  <th>Types</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {matches.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <span className="poke-cell">
                        <Sprite id={p.id} alt={p.name} />
                        {p.name}
                      </span>
                    </td>
                    <td>
                      <TypePills types={p.types} />
                    </td>
                    <td>
                      <button type="button" className="btn small" onClick={() => setTeam([...team, blank(p.id)])}>
                        Add
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {openMember != null && team[openMember] ? (() => {
          const index = openMember;
          const m = team[index];
          const learned = sim?.data.stats[String(m.id)]?.learn || [];
          const moves = [...new Set(learned.filter((row) => row[0] <= m.level).map((row) => row[1]))];
          return (
            <article className="member">
              <div className="member-body">
                <div className="grid cols-4">
                  <Field label="Level">
                    <input type="number" value={String(m.level)} onChange={(e) => updateMember(index, { level: Number(e.target.value) })} />
                  </Field>
                  <Field label="Rank">
                    <select value={String(m.rank)} onChange={(e) => updateMember(index, { rank: Number(e.target.value) })}>
                      {["0", "1", "2", "3", "4", "5"].map((r) => (
                        <option key={r} value={r}>
                          {r === "0" ? "No rank" : "Rank " + r}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Favorite flavor">
                    <select
                      value={m.taste}
                      onChange={(e) => {
                        const v = e.target.value;
                        updateMember(index, { taste: v, penalty: v ? PENALTY[v] : "" });
                      }}
                    >
                      {TASTES.map((t) => (
                        <option key={t.value || "none"} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Shiny Dex bonus">
                    <select value={String(m.shinyBonus)} onChange={(e) => updateMember(index, { shinyBonus: Number(e.target.value) })}>
                      {[0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20].map((n) => (
                        <option key={n} value={String(n)}>
                          +{n}%
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                <label className="switch">
                  <input type="checkbox" checked={m.shiny} onChange={(e) => updateMember(index, { shiny: e.target.checked })} />
                  Shiny
                </label>
                <p className="muted">Disabled moves: {m.ban.length ? m.ban.map(moveName).join(", ") : "none"}</p>
                <div className="move-grid">
                  {moves.slice(0, 16).map((mv) => (
                    <label key={mv} className={"move" + (m.ban.includes(mv) ? " banned" : "")}>
                      <input
                        type="checkbox"
                        checked={m.ban.includes(mv)}
                        onChange={(e) =>
                          updateMember(index, {
                            ban: e.target.checked ? [...m.ban, mv] : m.ban.filter((x) => x !== mv),
                          })
                        }
                      />
                      {moveName(mv)}
                    </label>
                  ))}
                </div>
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn ghost"
                    disabled={index === 0}
                    onClick={() => {
                      const next = [...team];
                      const t = next[index - 1];
                      next[index - 1] = next[index];
                      next[index] = t;
                      setTeam(next);
                    }}
                  >
                    Move up
                  </button>
                  <button
                    type="button"
                    className="btn ghost"
                    disabled={index === team.length - 1}
                    onClick={() => {
                      const next = [...team];
                      const t = next[index + 1];
                      next[index + 1] = next[index];
                      next[index] = t;
                      setTeam(next);
                    }}
                  >
                    Move down
                  </button>
                  <button type="button" className="btn ghost" onClick={() => setTeam(team.filter((_, i) => i !== index))}>
                    Remove
                  </button>
                </div>
              </div>
            </article>
          );
        })() : null}
        <p className="muted">This mode uses up to {limit} Pokémon. Extra members stay listed but are not sent into the battle.</p>
      </section>

      <section className="card run-bar">
        <Field label="Samples">
          <select value={runs} onChange={(e) => setRuns(e.target.value)}>
            <option value="100">100</option>
            <option value="1000">1,000</option>
            <option value="10000">10,000</option>
          </select>
        </Field>
        <Field label="Random seed">
          <input type="number" value={seed} onChange={(e) => setSeed(e.target.value)} />
        </Field>
        {mode === "roam" ? (
          <label className="switch">
            <input type="checkbox" checked={masterBall} onChange={(e) => setMasterBall(e.target.checked)} />
            Master Ball available
          </label>
        ) : null}
      </section>

      {mode === "duel" ? (
        <section className="card">
          <div className="section-head">
            <h2>Opponent team</h2>
            <p>Custom battle, up to 6 opponents.</p>
          </div>
          <Field label="Find opponent">
            <input value={enemyPick} onChange={(e) => setEnemyPick(e.target.value)} placeholder="Name or Pokédex number" />
          </Field>
          {enemyMatches.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Pokémon</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {enemyMatches.map((p) => (
                    <tr key={p.id}>
                      <td>{p.name}</td>
                      <td>
                        <button
                          type="button"
                          className="btn small"
                          onClick={() => setEnemies([...enemies, blank(p.id)].slice(0, 6))}
                        >
                          Add opponent
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          {enemies.map((m, index) => (
            <div key={index} className="grid cols-4 enemy-row">
              <strong>{nameOf(m.id)}</strong>
              <Field label="Level">
                <input
                  type="number"
                  value={String(m.level)}
                  onChange={(e) => updateMember(index, { level: Number(e.target.value) }, true)}
                />
              </Field>
              <Field label="Rank">
                <select
                  value={String(m.rank)}
                  onChange={(e) => updateMember(index, { rank: Number(e.target.value) }, true)}
                >
                  {["0", "1", "2", "3", "4", "5"].map((r) => (
                    <option key={r} value={r}>
                      Rank {r}
                    </option>
                  ))}
                </select>
              </Field>
              <button type="button" className="btn ghost" onClick={() => setEnemies(enemies.filter((_, i) => i !== index))}>
                Remove
              </button>
            </div>
          ))}
        </section>
      ) : null}

      <section className="card results">
        <div className="section-head">
          <h2>Results</h2>
        </div>
        <button type="button" className="btn primary" onClick={simulate} disabled={busy || !sim}>
          {busy ? "Simulating…" : sim ? "Simulate" : "Loading engine…"}
        </button>
        {error ? (
          <div className="callout warn">
            <strong>Could not simulate</strong>
            <p>{error}</p>
          </div>
        ) : null}
        {result ? (
          <>
            <div className="stat-hero">
              <div>
                <span>{rateLabel}</span>
                <strong>{pct(typeof result.rate === "number" ? result.rate : null)}</strong>
                <em>{nRuns ? nRuns + " runs" : ""}</em>
              </div>
              <div>
                <span>95% interval</span>
                <strong>{interval ? pct(interval[0]) + " – " + pct(interval[1]) : "—"}</strong>
              </div>
            </div>
            <dl className="stats">
              <div>
                <dt>Average turns</dt>
                <dd>{num(typeof result.avgTurns === "number" ? result.avgTurns : null)}</dd>
              </div>
              <div>
                <dt>Average turns in wins</dt>
                <dd>{num(typeof result.avgWinTurns === "number" ? result.avgWinTurns : null)}</dd>
              </div>
              <div>
                <dt>Average damage</dt>
                <dd>{num(typeof result.avgDamage === "number" ? result.avgDamage : null, 0)}</dd>
              </div>
              <div>
                <dt>Damage range</dt>
                <dd>
                  {num(typeof result.min === "number" ? result.min : null, 0)} –{" "}
                  {num(typeof result.max === "number" ? result.max : null, 0)}
                </dd>
              </div>
              <div>
                <dt>Wins / losses</dt>
                <dd>
                  {String(result.wins ?? "—")} / {String(nRuns - Number(result.wins ?? 0))}
                </dd>
              </div>
            </dl>
            {depth ? (
              <p>
                Floor estimate: mean {num(depth.mean)}, median {num(depth.median)}, typical range {num(depth.low, 0)}–
                {num(depth.high, 0)}.
              </p>
            ) : null}
            {damage.length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Member</th>
                      <th className="end">Average damage</th>
                      <th className="end">Share of runs still standing</th>
                    </tr>
                  </thead>
                  <tbody>
                    {damage.map((d, i) => (
                      <tr key={i}>
                        <td>{nameOf(team[i] ? team[i].id : null)}</td>
                        <td className="end">{num(nRuns ? d / nRuns : d, 0)}</td>
                        <td className="end">
                          {Array.isArray(result.alive) && nRuns ? pct((result.alive as number[])[i] / nRuns) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </>
        ) : (
          <p className="muted">Run a simulation to see the win rate, turns, and damage.</p>
        )}
      </section>

      {log.length ? (
        <section className="card">
          <div className="section-head">
            <h2>Sample battle</h2>
            <p>{sampleWin == null ? undefined : sampleWin ? "This sample run was a win." : "This sample run was a loss."}</p>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Side</th>
                  <th>Attacker</th>
                  <th>Move</th>
                  <th>Target</th>
                  <th>Damage</th>
                  <th>Target HP after</th>
                </tr>
              </thead>
              <tbody>
                {log.map((row, i) => (
                  <tr key={i} className={row.foe ? "foe" : ""}>
                    <td>{row.foe ? "Opponent" : "Team"}</td>
                    <td>{nameOf(row.from)}</td>
                    <td>{moveName(row.move)}</td>
                    <td>{nameOf(row.to)}</td>
                    <td>{num(row.dmg, 0)}</td>
                    <td>{row.hp == null ? "—" : num(Math.max(0, row.hp), 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section className="card">
        <div className="section-head">
          <h2>Pokédex</h2>
          <p>Search the 910 species and forms in the live game.</p>
        </div>
        <Field label="Search by name or number">
          <input value={dexQuery} onChange={(e) => setDexQuery(e.target.value)} placeholder="Lugia or 249" />
        </Field>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>No.</th>
                <th>Pokémon</th>
                <th>Types</th>
                <th>BST</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {dexMatches.map((p: DexEntry) => (
                <tr key={p.id}>
                  <td>{p.id}</td>
                  <td>
                    <span className="poke-cell">
                      <Sprite id={p.id} alt={p.name} />
                      {p.name}
                    </span>
                  </td>
                  <td>
                    <TypePills types={p.types} />
                  </td>
                  <td>{p.bst}</td>
                  <td>
                    <button type="button" className="btn small" onClick={() => setDexId(p.id)}>
                      Open
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          {dex.name} · {dex.types.join(" / ")}
          {dex.legendary ? " · Legendary" : ""}
          {dex.mythical ? " · Mythical" : ""}
        </p>
        {simStats ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th className="end">HP</th>
                  <th className="end">Attack</th>
                  <th className="end">Defense</th>
                  <th className="end">Sp. Atk</th>
                  <th className="end">Sp. Def</th>
                  <th className="end">Speed</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="end">{simStats.base.hp}</td>
                  <td className="end">{simStats.base.atk}</td>
                  <td className="end">{simStats.base.def}</td>
                  <td className="end">{simStats.base.spa}</td>
                  <td className="end">{simStats.base.spd}</td>
                  <td className="end">{simStats.base.spe}</td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : null}
        {simStats ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Level</th>
                  <th>Move</th>
                  <th>Type</th>
                  <th>Category</th>
                  <th>Power</th>
                </tr>
              </thead>
              <tbody>
                {simStats.learn.slice(0, 40).map((row, i) => {
                  const mv = sim?.data.moves[row[1]];
                  return (
                    <tr key={i}>
                      <td>{row[0]}</td>
                      <td>{moveName(row[1])}</td>
                      <td>{mv ? mv.type : "—"}</td>
                      <td>{mv ? mv.cat : "—"}</td>
                      <td>{mv ? String(Math.round(mv.power)) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>

      <section className="card">
        <div className="section-head">
          <h2>Type chart</h2>
          <p>Live game type chart. Choose the attacking type.</p>
        </div>
        <Field label="Attacking type">
          <select value={atkType} onChange={(e) => setAtkType(e.target.value)}>
            {DATA.types.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </Field>
        <div className="table-wrap chart">
          <table>
            <thead>
              <tr>
                {DATA.types.map((t) => (
                  <th key={t}>
                    <span className="type" style={{ background: TYPE_COLORS[t] || "#64748b" }}>
                      {t}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                {chartRow.map((v, i) => (
                  <td key={DATA.types[i]} className={"mult m" + String(v).replace(".", "")}>
                    {String(v)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="card notes">
        <div className="section-head">
          <h2>Mechanics and what changed</h2>
        </div>
        <p>
          Confirmed from the live game 0.6.401: damage uses level factor 2×level/5+2, a 1.06 level-gap multiplier, then STAB
          1.5, type effectiveness, weather or night, a 0.85–1.00 roll, and a 1/24 critical hit at 1.5×. Stats use rank ×1.15,
          shiny and Shiny Dex bonuses, and tastes. Elite HP uses base 2.7 times each boss's live tier adjustment.
        </p>
        <p>
          Updated versus the older guide tool (built on 0.6.342): Azumarill, Slaking, Medicham, and Diggersby base stats; 41
          learnsets; Geomancy, Heat Crash, and Crush Grip; Poison Gas status chance; legendary, elite, shiny elite, roaming,
          Mega, and Chapter Mega boss HP and power; shiny elite stat bonus 15%; Xerneas burst move; Arceus world-boss power
          0.8 to 0.48 and shield type bonus 1.5; Norman's gym power 0.84 to 1.05; daily-raid HP and power for the four
          species whose base stats changed; Battle Tower shiny floors 201, 211, and 221; Arceus plate bonus of 1% per rank-V
          form, 20% for all forms.
        </p>
        <div className="callout info">
          <strong>From the older guide only</strong>
          <p>
            Region-exploration routes are the guide's sampled routes, except Norman's gym power, which was updated from the
            live game. Trainer-name lists used only for Tower labels were not rechecked against the live game.
          </p>
        </div>
      </section>
    </div>
  );
}
