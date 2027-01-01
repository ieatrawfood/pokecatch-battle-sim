import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { MyBoxPanel } from "./MyBoxPanel";
import rawData from "./data.json";
import spriteMap from "./sprite-map.json";
import bossMetaRaw from "./boss-meta.json";
import chapterLocationsRaw from "./chapter-locations.json";
import bannerFoesRaw from "./banner-foes.json";
import { boot, bootSync } from "./engine";
import { applyTheme, persistTheme, readStoredTheme, resolveTheme, systemTheme, type Theme } from "./theme";
import type { BattleLogRow, Member, Named, PageData, SimApi } from "./types";

const DATA = rawData as PageData;
const UNDER_BAYS_MAX = 4;
const UNDER_STARTS = [1, 25, 50, 75, 100, 150];
const UNDER_CAVES = [
  { key: "flooded", name: "Flooded", types: ["water", "grass", "electric"] },
  { key: "volcanic", name: "Volcanic", types: ["fire", "rock", "ground"] },
  { key: "crystal", name: "Crystal", types: ["ice", "psychic", "steel"] },
  { key: "dark", name: "Shadowy", types: ["ghost", "dark", "poison"] },
  { key: "ancient", name: "Ancient", types: ["dragon", "fighting", "fairy"] },
  { key: "galleries", name: "Tunnels", types: ["normal", "bug", "flying"] },
  { key: "lush", name: "Overgrown", types: ["grass", "bug", "fairy"] },
  { key: "industrial", name: "Industrial", types: ["electric", "steel", "poison"] },
  { key: "frozen", name: "Frozen", types: ["ice", "water", "flying"] },
  { key: "ossuary", name: "Boneyard", types: ["ghost", "ground", "rock"] },
  { key: "hideout", name: "Hideout", types: ["fighting", "dark", "normal"] },
  { key: "meteor", name: "Meteorite", types: ["dragon", "fire", "psychic"] },
];
const NO_BANNER_MODES = new Set(["chapter", "league", "tower", "candy", "underground"]);
function caveLabel(key: string): string {
  const cave = UNDER_CAVES.find((row) => row.key === key);
  if (!cave) return key;
  return cave.name + " · " + cave.types.map((type) => type[0].toUpperCase() + type.slice(1)).join(" / ");
}
const SPRITES = spriteMap as Record<string, number>;
const BOSS_META = bossMetaRaw as Record<string, { weather: string; night: boolean; region?: string }>;
const CHAPTER_LOCATIONS = chapterLocationsRaw as Record<string, string>;
const BANNER_FOES = bannerFoesRaw as {
  gyms: Record<string, { id: number; level: number }>;
  chapters: Record<string, { id: number; level: number }>;
  leagues: Record<string, string>;
  underground: Record<string, number>;
  towerTypes: (string[] | null)[];
  candy: Record<string, number>;
};
const TASTE_COLORS: Record<string, string> = {
  atk: "#ff5a4e",
  def: "#ffd23f",
  spa: "#4ea3ff",
  spd: "#4fd16b",
  spe: "#ff8ad1",
  all: "#d9a8ff",
};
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
  { value: "mega", label: "Mega Elite" },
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
const BOSS_BOARD_MODES = new Set(["elite", "chroma", "zone", "mega", "roam", "event"]);
const STAGE_MODES = new Set(["elite", "mega"]);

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

function guideMember(id: number): Member {
  return { id, level: 100, rank: 0, shiny: false, shinyBonus: 0, taste: "", tastePct: 20, penalty: "", penaltyPct: 20, ban: [] };
}

const EXAMPLE: Member[] = [248, 94, 212, 47, 442, 130].map(guideMember);
const REGIONS = ["kanto", "johto", "hoenn", "sinnoh", "unova", "kalos"];
const GUIDE = "https://eeeeeeeedison.github.io/pokecatch-online-guide/en";
function teamLimit(mode: string): number {
  if (mode === "underground") return 3;
  if (mode === "raid") return 2;
  if (mode === "bloc") return 10;
  return 6;
}

function spriteId(id: number): number {
  return SPRITES[String(id)] || id;
}

const ASSET_BASE = import.meta.env.BASE_URL;

function arenaScene(mode: string, foeId: number): string {
  const night = bossMeta(foeId).night;
  const primary = (DATA.dex.find((row) => row.id === foeId)?.types || [])[0] || "";
  if (night || mode === "underground" || mode === "worldboss" || mode === "worldCatch") return "moon";
  if (primary === "psychic" || primary === "ghost" || primary === "dark") return "moon";
  if (primary === "ice") return "snow";
  if (primary === "fire" || primary === "ground" || primary === "rock") return "desert";
  if (primary === "water" || primary === "flying") return "sea";
  if (primary === "normal" || primary === "fairy") return "flower";
  return "forest";
}

function Sprite({ id, shiny, alt }: { id: number; shiny?: boolean; alt: string }) {
  const [step, setStep] = useState(0);
  useEffect(() => setStep(0), [id, shiny]);
  const mapped = spriteId(id);
  const sources = [
    `https://eeeeeeeedison.github.io/pokecatch-online-guide/sprites/pokemon/${mapped}.png`,
    ...(mapped !== id ? [`https://eeeeeeeedison.github.io/pokecatch-online-guide/sprites/pokemon/${id}.png`] : []),
    `https://pokecatch-online.app/assets/pokemon/${shiny ? "shiny/" : ""}${id}.png`,
    `https://pokecatch-online.app/assets/pokemon/${id}.png`,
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

function stageAvailable(stage: string, id: number): boolean {
  if (stage === "capture") {
    return DATA.mega.some((row) => row.id === id) || DATA.roam.some((row) => row.id === id) || DATA.zone.some((row) => row.id === id);
  }
  if (stage === "shiny") return DATA.chroma.some((row) => row.id === id);
  return DATA.elite.some((row) => row.id === id);
}

function isMegaBoss(id: number) {
  return DATA.mega.some((row) => row.id === id);
}

function eliteBossChoices() {
  const seen = new Set<number>();
  const rows: { value: string; label: string }[] = [];
  for (const row of [...DATA.elite, ...DATA.roam, ...DATA.events, ...DATA.zone]) {
    if (seen.has(row.id) || isMegaBoss(row.id)) continue;
    seen.add(row.id);
    rows.push({ value: String(row.id), label: row.name });
  }
  return rows;
}

function chapterRaidLabel(row: { id: number; name: string; region: string }) {
  const place = CHAPTER_LOCATIONS[String(row.id)];
  const region = row.region[0].toUpperCase() + row.region.slice(1);
  return place ? `${row.name} · ${place} · ${region}` : `${row.name} · ${region}`;
}

function firstOfType(type: string) {
  return DATA.dex.find((p) => p.types.includes(type))?.id || 25;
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
    chroma: "M12 3l2.2 6.6H21l-5.4 4 2.1 6.4L12 16.8 6.3 20l2.1-6.4L3 9.6h6.8z",
    zone: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z",
    roam: "M4 12h16M14 6l6 6-6 6",
    gym: "M5 20V8l7-4 7 4v12",
    event: "M12 3l2 6h6l-5 4 2 6-5-4-5 4 2-6-5-4h6z",
    raid: "M4 7h16v10H4zM8 7V5h8v2",
  };
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[mode] || "M5 12h14"} />
    </svg>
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
  const [boxPanelOpen, setBoxPanelOpen] = useState(false);
  const [boxCount, setBoxCount] = useState(0);
  const [topMode, setTopMode] = useState("elite");
  const [stage, setStage] = useState("capture");
  const [mode, setMode] = useState("zone");
  const [target, setTarget] = useState("150");
  const [forme, setForme] = useState("");
  const [tier, setTier] = useState("5");
  const [bossOpen, setBossOpen] = useState(false);
  const [leagueTier, setLeagueTier] = useState("1");
  const [fromFloor, setFromFloor] = useState("1");
  const [bayCount, setBayCount] = useState(UNDER_BAYS_MAX);
  const [bayCaves, setBayCaves] = useState<string[]>(() => Array(UNDER_BAYS_MAX).fill(""));
  const [bayFloors, setBayFloors] = useState<string[]>(() => Array(UNDER_BAYS_MAX).fill("1"));
  const [bayTeams, setBayTeams] = useState<Member[][]>(() => Array.from({ length: UNDER_BAYS_MAX }, () => []));
  const [activeBay, setActiveBay] = useState(0);
  const [bayResults, setBayResults] = useState<{ bay: number; cave: string; floor: number; result: Record<string, unknown> }[]>([]);
  const surfaceTeam = useRef<Member[] | null>(null);
  const [date, setDate] = useState("2026-12-28");
  const [flavor, setFlavor] = useState("atk");
  const [damageGoal, setDamageGoal] = useState("100000");
  const [boost, setBoost] = useState("1");
  const [shieldType, setShieldType] = useState("");
  const [masterBall, setMasterBall] = useState(false);
  const [runs, setRuns] = useState("100");
  const [seed, setSeed] = useState("2026");
  const [team, setTeam] = useState<Member[]>(EXAMPLE);
  const [enemies, setEnemies] = useState<Member[]>([blank(150)]);
  const [pick, setPick] = useState("");
  const [enemyPick, setEnemyPick] = useState("");
  const [error, setError] = useState("");
  const [bossQuery, setBossQuery] = useState("");
  const [bossRegion, setBossRegion] = useState("all");
  const [movesOpen, setMovesOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [baseline, setBaseline] = useState<number | null>(null);
  const [swapMode, setSwapMode] = useState(false);
  const [eventFight, setEventFight] = useState(false);
  const [exploreKind, setExploreKind] = useState("chapter");
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [bossHp, setBossHp] = useState(0);
  const [log, setLog] = useState<BattleLogRow[]>([]);
  const [sampleWin, setSampleWin] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [openMember, setOpenMember] = useState<number | null>(0);

  useEffect(() => {
    if (mode !== "underground") return;
    setBayTeams((prev) => {
      const copy = prev.slice();
      copy[activeBay] = team.slice(0, 3);
      return copy;
    });
  }, [team, activeBay, mode]);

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
    if (topMode === "elite") return eliteBossChoices();
    if (topMode === "mega") return list(DATA.mega);
    if (mode === "elite") return list(DATA.elite);
    if (mode === "chroma") return list(DATA.chroma);
    if (mode === "mega") return list(DATA.mega);
    if (mode === "chapterRaid") return DATA.chapterRaid.map((r) => ({ value: String(r.id), label: chapterRaidLabel(r) }));
    if (mode === "zone") return list(DATA.zone);
    if (mode === "roam") return list(DATA.roam);
    if (mode === "league") return DATA.leagues.map((r) => ({ value: r, label: r[0].toUpperCase() + r.slice(1) }));
    if (mode === "gym") return DATA.gyms.map((g) => ({ value: String(g.id), label: g.name }));
    if (mode === "chapter" && exploreKind === "gym") return DATA.gyms.map((g) => ({ value: String(g.id), label: g.name }));
    if (mode === "chapter" && exploreKind === "raid") return DATA.raids.map((id) => ({ value: String(id), label: nameOf(id) }));
    if (mode === "chapter") return DATA.chapters.map((c) => ({ value: String(c.id), label: c.id + ". " + c.name }));
    if (mode === "candy") return DATA.candy.map((t) => ({ value: t, label: t }));
    if (mode === "underground") return DATA.under.map((t) => ({ value: t, label: t }));
    if (mode === "bloc") return list(DATA.bloc);
    if (mode === "event") return list(DATA.events);
    if (mode === "raid") return DATA.raids.map((id) => ({ value: String(id), label: nameOf(id) }));
    if (mode === "worldboss" || mode === "worldCatch") return [{ value: "493", label: "Arceus" }];
    return [];
  }, [mode, topMode, exploreKind]);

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
  function applyStage(nextStage: string, bossId = target) {
    const id = Number(bossId);
    const stageToUse = stageAvailable(nextStage, id) ? nextStage : STAGES.find((s) => stageAvailable(s.value, id))?.value || nextStage;
    setStage(stageToUse);
    setEventFight(false);
    setResult(null);
    setError("");
    if (stageToUse === "capture") {
      const nextMode = topMode === "mega" && DATA.mega.some((row) => row.id === id) ? "mega" : captureModeFor(id);
      setMode(nextMode);
      setTier("0");
    } else if (stageToUse === "shiny") {
      setMode("chroma");
      setTier("0");
    } else {
      setMode("elite");
      setTier(stageToUse);
    }
  }

  function chooseBoss(next: string) {
    setTarget(next);
    setForme("");
    setBossOpen(false);
    setEventFight(false);
    setResult(null);
    if (STAGE_MODES.has(topMode)) applyStage(stage, next);
  }

  function changeMode(next: string) {
    if (mode === "underground" && next !== "underground") {
      setBayTeams((prev) => {
        const copy = prev.slice();
        copy[activeBay] = team.slice(0, 3);
        return copy;
      });
      if (surfaceTeam.current) setTeam(surfaceTeam.current);
      surfaceTeam.current = null;
    }
    setTopMode(next);
    setMode(next);
    setForme("");
    setBossOpen(false);
    setResult(null);
    setError("");
    setEventFight(false);
    if (next === "elite") {
      setTarget("150");
      applyStage("capture", "150");
      return;
    }
    if (next === "mega") {
      const id = String(DATA.mega[0].id);
      setTarget(id);
      applyStage("capture", id);
      return;
    }
    if (next === "chapter") {
      setExploreKind("chapter");
      setMode("chapter");
      setTarget("1");
      return;
    }
    const first = next === "elite" ? DATA.elite[0] : next === "chroma" ? DATA.chroma.find((x) => x.id === 71501) || DATA.chroma[0] : next === "mega" ? DATA.mega[0] : next === "zone" ? DATA.zone.find((x) => x.id === 150) || DATA.zone[0] : null;
    if (next === "league") setTarget("kanto");
    else if (next === "tower" || next === "candy") setTarget("normal");
    else if (next === "underground") {
      if (surfaceTeam.current == null) surfaceTeam.current = team;
      const seeded = (bayTeams[0] || []).length ? bayTeams[0].slice(0, 3) : team.slice(0, 3);
      setActiveBay(0);
      setBayTeams((prev) => {
        const copy = prev.slice();
        if (!copy[0]?.length) copy[0] = seeded;
        return copy;
      });
      setTeam(seeded);
      setTarget(bayCaves[0] || "flooded");
      setFromFloor(bayFloors[0] || "1");
    }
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

  function buildRequest(forBuilder = false): Record<string, unknown> | string {
    const n = Number(runs);
    const s = Number(seed);
    if (![100, 1000, 10000].includes(n)) return "Samples must be 100, 1,000, or 10,000.";
    if (!Number.isInteger(s) || s < 0 || s > 2147483647) return "Seed must be a whole number from 0 to 2147483647.";
    const limit = teamLimit(mode === "chapter" && exploreKind === "raid" ? "raid" : mode);
    const party = forBuilder ? [blank(1)] : team.slice(0, limit);
    if (!party.length) return "Add at least one Pokémon.";
    if (!forBuilder) for (const m of party) {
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
    if (eventFight && DATA.events.some((row) => row.id === numeric)) return { ...base, mode: "event", target: numeric };
    if (mode === "zone") return withForme({ ...base, mode: "zone", tier: 0, target: numeric });
    if (mode === "roam") return { ...base, mode: "roam", target: numeric, masterBall };
    if (mode === "league") return { ...base, mode: "elite", encounter: "league", tier: Number(leagueTier), target };
    if (mode === "gym" || (mode === "chapter" && exploreKind === "gym")) return { ...base, mode: "gym", target: numeric };
    if (mode === "chapter" && exploreKind === "raid") return { ...base, mode: "raid", target: numeric };
    if (mode === "chapter") return { ...base, mode: "chapter", target: numeric };
    if (mode === "tower") return { ...base, mode: "tower", target: "normal", fromFloor: Number(fromFloor), date };
    if (mode === "candy") return { ...base, mode: "candy", target, fromFloor: Number(fromFloor), date };
    if (mode === "underground") return { ...base, mode: "underground", target: bayCaves[activeBay] || target, fromFloor: Number(bayFloors[activeBay] || fromFloor) };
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

  function selectBay(index: number) {
    setBayTeams((prev) => {
      const copy = prev.slice();
      copy[activeBay] = team.slice(0, 3);
      return copy;
    });
    setActiveBay(index);
    setTeam((bayTeams[index] || []).slice(0, 3));
    setTarget(bayCaves[index] || "flooded");
    setFromFloor(bayFloors[index] || "1");
    setOpenMember(0);
    setResult(null);
  }

  function simulate() {
    setBusy(true);
    setError("");
    window.setTimeout(() => {
      try {
        const api = sim || bootSync();
        if (!api) {
          setError("Simulator is still loading.");
          setBusy(false);
          return;
        }
        if (mode === "underground") {
          const n = Number(runs);
          const s = Number(seed);
          if (![100, 1000, 10000].includes(n)) throw new Error("Samples must be 100, 1,000, or 10,000.");
          if (!Number.isInteger(s) || s < 0 || s > 2147483647) throw new Error("Seed must be a whole number from 0 to 2147483647.");
          const teams = bayTeams.slice();
          teams[activeBay] = team.slice(0, 3);
          const chosen = [];
          for (let bay = 0; bay < bayCount; bay++) {
            const cave = bayCaves[bay];
            if (!cave) continue;
            const party = teams[bay] || [];
            if (party.length !== 3) throw new Error("Bay " + (bay + 1) + " needs a team of 3.");
            chosen.push({ bay, cave, floor: Number(bayFloors[bay] || 1), party });
          }
          if (!chosen.length) throw new Error("Select a cave for at least one bay.");
          const nextResults = chosen.map((row) => {
            const req = { night: false, runs: n, seed: s, team: row.party, mode: "underground", target: row.cave, fromFloor: row.floor };
            return { bay: row.bay, cave: row.cave, floor: row.floor, result: api.run(req) };
          });
          setBayResults(nextResults);
          const focus = nextResults.find((row) => row.bay === activeBay) || nextResults[0];
          setResult(focus.result);
          const sampleReq = { night: false, runs: n, seed: s, team: teams[focus.bay] || team.slice(0, 3), mode: "underground", target: focus.cave, fromFloor: focus.floor };
          const sample = api.sample(sampleReq, s, 0);
          setLog(sample.log.slice(0, 80));
          setSampleWin(Boolean(sample.res.win));
          setBusy(false);
          return;
        }
        const req = buildRequest();
        if (typeof req === "string") {
          setError(req);
          setBusy(false);
          return;
        }
        setBayResults([]);
        const out = api.run(req);
        setResult(out);
        try {
          const prepared = api.setup(req);
          setBossHp(prepared.foes[0]?.max || 0);
        } catch {
          setBossHp(0);
        }
        const sampleSeed = Number(seed);
        const sample = api.sample(req, sampleSeed, 0);
        setLog(sample.log.slice(0, 80));
        setSampleWin(Boolean(sample.res.win));
      } catch (e) {
        setError(e instanceof Error ? e.message : "Simulation failed. Check the party and battle settings.");
        setResult(null);
        setBayResults([]);
      }
      setBusy(false);
    }, 20);
  }

  const limit = teamLimit(mode === "chapter" && exploreKind === "raid" ? "raid" : mode);
  const damage = result && Array.isArray(result.damage) ? (result.damage as number[]) : [];
  const nRuns = result && typeof result.n === "number" ? result.n : 0;
  const depth = result && result.depth && typeof result.depth === "object" ? (result.depth as Record<string, number>) : null;
  const interval = result && Array.isArray(result.interval) ? (result.interval as number[]) : null;

  const bannerFoe = (() => {
    if (mode === "duel") return { id: enemies[0]?.id || 0, level: enemies[0]?.level || 100 };
    if (mode === "worldboss" || mode === "worldCatch") return { id: 493, level: 100 };
    if (mode === "gym") return BANNER_FOES.gyms[target] || { id: 74, level: 14 };
    if (mode === "chapter") return BANNER_FOES.chapters[target] || { id: 16, level: 2 };
    if (mode === "league") {
      const chapter = BANNER_FOES.leagues[target];
      return (chapter && BANNER_FOES.chapters[chapter]) || { id: 87, level: 77 };
    }
    if (mode === "underground") return { id: BANNER_FOES.underground[target] || 3, level: 100 };
    if (mode === "raid") return { id: Number(target) || 25, level: 100 };
    if (mode === "candy") return { id: BANNER_FOES.candy[target] || 18, level: Math.min(100, Number(fromFloor) || 1) };
    if (mode === "tower") {
      const floor = Math.max(1, Number(fromFloor) || 1);
      const types = BANNER_FOES.towerTypes[(floor - 1) % BANNER_FOES.towerTypes.length];
      return { id: types?.[0] ? firstOfType(types[0]) : 19, level: Math.min(100, floor + 5) };
    }
    if (mode === "bloc") return { id: Number(target) || 143, level: 100 };
    return { id: Number(forme || target) || 150, level: 100 };
  })();
  const opponentLabel =
    mode === "duel"
      ? enemies.map((m) => nameOf(m.id)).join(", ") || "Custom opponent"
      : mode === "chapterRaid"
        ? chapterRaidLabel(DATA.chapterRaid.find((r) => String(r.id) === target) || DATA.chapterRaid[0])
        : options.find((o) => o.value === target)?.label || target;
  const lead = team[0];
  const foeId = bannerFoe.id;
  const rateLabel = mode === "tower" || mode === "candy" || mode === "underground" || mode === "bloc" ? "Clear rate" : "Win rate";
  const modeLabel = MODES.find((m) => m.value === topMode)?.label || mode;
  const stageLabel = STAGE_MODES.has(topMode) ? STAGES.find((s) => s.value === stage)?.label || stage : opponentLabel;
  const bossTypes = mode === "underground"
    ? UNDER_CAVES.find((cave) => cave.key === (bayCaves[activeBay] || target))?.types || []
    : DATA.dex.find((p) => p.id === foeId)?.types || DATA.dex.find((p) => p.id === Number(target))?.types || [];
  const meta = bossMeta(Number(forme || target) || 150);
  const weatherLabel = WEATHER_LABEL[meta.weather] || meta.weather;
  const bossChoices = topMode === "elite" ? eliteBossChoices() : topMode === "mega" ? DATA.mega.map((r) => ({ value: String(r.id), label: r.name })) : options;
  const showBoard = !NO_BANNER_MODES.has(topMode);
  const showStages = STAGE_MODES.has(topMode);
  const scene = arenaScene(mode, foeId);

  const selected = team[openMember ?? 0];
  const selectedIndex = openMember ?? 0;
  const learned = selected ? sim?.data.stats[String(selected.id)]?.learn || [] : [];
  const selectedMoves = selected ? [...new Set(learned.filter((row) => row[0] <= selected.level).map((row) => row[1]))] : [];
  const wins = result && typeof result.wins === "number" ? result.wins : 0;
  const rate = result && typeof result.rate === "number" ? result.rate : 0;
  const avgTurns = result && typeof result.avgTurns === "number" ? result.avgTurns : 0;
  const avgWinTurns = result && typeof result.avgWinTurns === "number" ? result.avgWinTurns : 0;
  const avgDamage = result && typeof result.avgDamage === "number" ? result.avgDamage : 0;
  const avgFainted = result && typeof result.avgFainted === "number" ? result.avgFainted : 0;
  const catchRate = result && typeof result.catchRate === "number" ? result.catchRate : 3 / 255;
  const attempts = result && typeof result.attempts === "number" ? result.attempts : rate > 0 ? 1 / (rate * catchRate) : 0;
  const seconds = Math.max(1, Math.round(avgTurns * 5.9));
  const totalSeconds = Math.round(attempts * seconds);
  const alive = result && Array.isArray(result.alive) ? (result.alive as number[]) : [];
  const memberDamage = damage.map((value) => (nRuns ? value / nRuns : value));
  const damageTotal = memberDamage.reduce((sum, value) => sum + value, 0) || 1;
  const pickerRows = bossChoices.filter((row) => {
    const id = Number(row.value);
    const region = BOSS_META[String(id)]?.region || "";
    const q = bossQuery.trim().toLowerCase();
    if (bossRegion !== "all" && region !== bossRegion) return false;
    if (!q) return true;
    return row.label.toLowerCase().includes(q) || row.value.includes(q);
  });
  const pickerGroups = REGIONS.map((region) => ({
    region,
    rows: pickerRows.filter((row) => (BOSS_META[row.value]?.region || "") === region),
  })).filter((group) => group.rows.length);
  const otherRows = pickerRows.filter((row) => !REGIONS.includes(BOSS_META[row.value]?.region || ""));

  function formatClock(total: number) {
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h) return `${h} h ${m} min`;
    return `${m} min ${s} s`;
  }

  return (
    <div className="shell">
      <header className="topbar">
        <a className="brand" href={GUIDE + "/"}>
          <span className="brand-mark">●</span>
          PokeCatch Guide
        </a>
        <div className="topbar-actions">
          <span className="search-pill">Search Guide</span>
          <a href={GUIDE + "/"}>Home</a>
          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            aria-pressed={theme === "dark"}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? "☀" : "☾"}
          </button>
        </div>
      </header>
      <div className="frame">
        <main className="tool">
          <h1 className="tool-banner">
            <span className="banner-icon">▥</span>
            Win Rate Simulator
            <span className="banner-ver">v1.9.0</span>
            <img className="banner-logo" src={`${ASSET_BASE}pokecatch-logo.png`} alt="Poke'Catch" />
          </h1>

          {bootError ? <div className="callout warn">{bootError}</div> : null}

          <div className="mode-toolbar">
            <div className="mode-grid" role="tablist" aria-label="Battle mode">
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
            <button type="button" className="my-box-tab" onClick={() => setBoxPanelOpen(true)}>
              My Box ({boxCount})
            </button>
          </div>

          {showBoard ? (
            <section className="boss-banner">
              <div className="boss-copy">
                <p className="boss-kicker">{modeLabel} · {stageLabel}</p>
                <div className="boss-title">
                  <h2>{mode === "chapterRaid" || mode === "duel" ? opponentLabel : forme ? nameOf(Number(forme)) : nameOf(foeId)}</h2>
                  <span className="version-badge">v1.6.0</span>
                </div>
                <div className="boss-chips">
                  <span className="lv">Lv.{bannerFoe.level}</span>
                  {bossTypes.map((type) => (
                    <span key={type} className="type-chip">{type[0].toUpperCase() + type.slice(1)}</span>
                  ))}
                </div>
                {mode !== "duel" ? (
                  <button type="button" className="choose-boss" onClick={() => setBossOpen((v) => !v)}>
                    {bossOpen ? "Close list ▴" : "Choose boss ▾"}
                  </button>
                ) : null}
                {Number(target) === 386 || forme ? (
                  <div className="form-row">
                    {DEOXYS_FORMS.map((form) => (
                      <button
                        key={form.value}
                        type="button"
                        className={(forme || "386") === form.value ? "on" : ""}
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
                <img className="vs-art" src={`${ASSET_BASE}home/${scene}.png`} alt="" />
                <div className="vs-fighter lead">
                  {lead ? <Sprite id={lead.id} shiny={lead.shiny} alt={nameOf(lead.id)} /> : <span className="sprite fallback">?</span>}
                </div>
                <b>VS</b>
                <div className="vs-fighter foe">
                  {Number.isFinite(foeId) && foeId > 0 ? <Sprite id={foeId} shiny={mode === "chroma"} alt={nameOf(foeId) || opponentLabel} /> : null}
                </div>
              </div>
            </section>
          ) : null}
          {mode === "underground" ? (
            <section className="cave-panel" aria-label="Pick opening caves">
              <div className="cave-head">
                <h2><span>1</span> Pick opening caves</h2>
                <label>Bays
                  <select value={bayCount} onChange={(e) => {
                    const next = Number(e.target.value);
                    setBayCount(next);
                    if (activeBay >= next) selectBay(next - 1);
                    setResult(null);
                  }}>
                    {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
                <strong>{bayCaves.slice(0, bayCount).filter(Boolean).length} / {bayCount}</strong>
              </div>
              <div className="cave-grid">
                {Array.from({ length: bayCount }, (_, index) => (
                  <div key={index} className={"cave-bay" + (activeBay === index ? " on" : "")}>
                    <button type="button" className="cave-bay-label" onClick={() => selectBay(index)}>Bay {index + 1}</button>
                    <select
                      aria-label={"Bay " + (index + 1) + " cave"}
                      value={bayCaves[index] || ""}
                      onChange={(e) => {
                        const cave = e.target.value;
                        setBayCaves((prev) => prev.map((value, i) => i === index ? cave : value));
                        if (activeBay === index) setTarget(cave || "flooded");
                        setResult(null);
                      }}
                    >
                      <option value="">Select cave</option>
                      {UNDER_CAVES.map((cave) => <option key={cave.key} value={cave.key}>{caveLabel(cave.key)}</option>)}
                    </select>
                    <label>Start floor
                      <select
                        value={bayFloors[index] || "1"}
                        onChange={(e) => {
                          const floor = e.target.value;
                          setBayFloors((prev) => prev.map((value, i) => i === index ? floor : value));
                          if (activeBay === index) setFromFloor(floor);
                          setResult(null);
                        }}
                      >
                        {UNDER_STARTS.map((floor) => <option key={floor} value={floor}>{floor}</option>)}
                      </select>
                    </label>
                  </div>
                ))}
              </div>
              <p className="cave-note">Each bay sends its own team of 3. Select a bay to edit that team.</p>
            </section>
          ) : null}
          {!STAGE_MODES.has(topMode) && topMode !== "elite" && topMode !== "mega" && topMode !== "chapterRaid" && mode !== "underground" ? (
            <section className="mode-extra">
              <h2>{modeLabel}</h2>
              <div className="grid cols-3">
                {topMode === "chapter" ? (
                  <Field label="Encounter">
                    <select
                      value={exploreKind}
                      onChange={(e) => {
                        const next = e.target.value;
                        setExploreKind(next);
                        setResult(null);
                        if (next === "gym") {
                          setMode("gym");
                          setTarget("1");
                        } else if (next === "raid") {
                          setMode("raid");
                          setTarget(String(DATA.raids[0]));
                        } else {
                          setMode("chapter");
                          setTarget("1");
                        }
                      }}
                    >
                      <option value="chapter">Chapter route</option>
                      <option value="gym">Gym</option>
                      <option value="raid">Daily raid</option>
                    </select>
                  </Field>
                ) : null}
                {mode !== "duel" && mode !== "underground" ? (
                  <Field label="Opponent">
                    <select value={options.some((o) => o.value === target) ? target : options[0]?.value || target} onChange={(e) => setTarget(e.target.value)}>
                      {(options.length ? options : [{ value: target, label: target }]).map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </Field>
                ) : mode === "duel" ? <p>Custom battle uses the opponent team below.</p> : null}
                {mode === "league" ? (
                  <Field label="League tier">
                    <select value={leagueTier} onChange={(e) => setLeagueTier(e.target.value)}>
                      <option value="0">Normal league</option>
                      <option value="1">Elite league</option>
                    </select>
                  </Field>
                ) : null}
                {mode === "tower" || mode === "candy" ? (
                  <Field label="Start floor"><input type="number" value={fromFloor} onChange={(e) => setFromFloor(e.target.value)} /></Field>
                ) : null}
                {mode === "bloc" ? (
                  <Field label="Taste">
                    <select
                      className="taste-select"
                      value={flavor}
                      onChange={(e) => setFlavor(e.target.value)}
                      style={{ background: TASTE_COLORS[flavor] || TASTE_COLORS.all, color: "#1f2937" }}
                    >
                      <option value="all" style={{ background: TASTE_COLORS.all }}>Weekend · All</option>
                      {TASTES.filter((t) => t.value).map((t) => (
                        <option key={t.value} value={t.value} style={{ background: TASTE_COLORS[t.value] }}>{t.label}</option>
                      ))}
                    </select>
                    <span className="taste-chips">
                      {["all", "atk", "def", "spa", "spd", "spe"].map((key) => (
                        <button
                          key={key}
                          type="button"
                          className={flavor === key ? "on" : ""}
                          style={{ background: TASTE_COLORS[key], color: "#1f2937" }}
                          onClick={() => setFlavor(key)}
                        >
                          {key === "all" ? "All" : TASTES.find((t) => t.value === key)?.label}
                        </button>
                      ))}
                    </span>
                  </Field>
                ) : null}
                {mode === "tower" || mode === "candy" ? (
                  <Field label="Date (UTC)"><input value={date} onChange={(e) => setDate(e.target.value)} /></Field>
                ) : null}
                {mode === "worldboss" ? (
                  <Field label="Damage goal"><input type="number" value={damageGoal} onChange={(e) => setDamageGoal(e.target.value)} /></Field>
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
                      {DATA.types.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </Field>
                ) : null}
                {mode === "roam" ? (
                  <label className="shiny-check">
                    <input type="checkbox" checked={masterBall} onChange={(e) => setMasterBall(e.target.checked)} />
                    Master Ball available
                  </label>
                ) : null}
              </div>
            </section>
          ) : null}

          {bossOpen && (topMode === "elite" || topMode === "mega" || topMode === "chapterRaid" || mode === "bloc") ? (
            <section className="boss-picker">
              <div className="picker-tools">
                <select value={bossRegion} onChange={(e) => setBossRegion(e.target.value)} aria-label="Region">
                  <option value="all">All regions</option>
                  {REGIONS.map((region) => <option key={region} value={region}>{region[0].toUpperCase() + region.slice(1)}</option>)}
                </select>
                <input value={bossQuery} onChange={(e) => setBossQuery(e.target.value)} placeholder="Name or number" />
              </div>
              {[...pickerGroups, ...(otherRows.length ? [{ region: "other", rows: otherRows }] : [])].map((group) => (
                <div key={group.region} className="picker-group">
                  <h3>{group.region[0].toUpperCase() + group.region.slice(1)}</h3>
                  <div className="picker-grid">
                    {group.rows.map((row) => (
                      <button
                        key={row.value}
                        type="button"
                        className={row.value === target ? "on" : ""}
                        onClick={() => chooseBoss(row.value)}
                      >
                        <Sprite id={Number(row.value)} alt={row.label} />
                        <span>{row.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </section>
          ) : null}
          {bossOpen && !(topMode === "elite" || topMode === "mega" || topMode === "chapterRaid" || mode === "bloc") && mode !== "duel" ? (
            <section className="boss-picker">
              <div className="picker-grid">
                {options.map((row) => (
                  <button key={row.value} type="button" className={row.value === target ? "on" : ""} onClick={() => chooseBoss(row.value)}>
                    <span>{row.label}</span>
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          {showStages ? (
            <div className="stage-strip">
              <div className="stage-row" role="tablist" aria-label="Stage">
                {STAGES.map((s) => {
                  const enabled = stageAvailable(s.value, Number(target));
                  return (
                    <button
                      key={s.value}
                      type="button"
                      role="tab"
                      aria-pressed={stage === s.value}
                      disabled={!enabled}
                      className={stage === s.value ? "on" : ""}
                      onClick={() => applyStage(s.value)}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
          {showBoard ? (
            <p className="status-line">
              <span>{meta.night ? "Fixed night" : "Fixed day"}</span>
              <span>{weatherLabel}</span>
              {mode === "roam" ? (
                <label className="shiny-check">
                  <input type="checkbox" checked={masterBall} onChange={(e) => setMasterBall(e.target.checked)} />
                  Master Ball available
                </label>
              ) : null}
              {DATA.events.some((row) => row.id === Number(target)) && stage === "capture" ? (
                <label className="shiny-check">
                  <input
                    type="checkbox"
                    checked={eventFight}
                    onChange={(e) => {
                      setEventFight(e.target.checked);
                      setResult(null);
                    }}
                  />
                  Event legend
                </label>
              ) : null}
            </p>
          ) : null}

          <MyBoxPanel
            sim={sim}
            dex={DATA.dex}
            chart={DATA.chart}
            mode={mode === "chapter" && exploreKind === "raid" ? "raid" : mode}
            modeLabel={modeLabel}
            bossName={mode === "underground" ? caveLabel(bayCaves[activeBay] || "") : mode === "chapterRaid" || mode === "duel" ? opponentLabel : forme ? nameOf(Number(forme)) : nameOf(foeId)}
            stageLabel={stageLabel}
            stageMode={showStages}
            limit={limit}
            bossTypes={bossTypes}
            buildRequest={() => buildRequest(true)}
            onLoadTeam={(next, raw) => {
              const loaded = mode === "underground" ? next.slice(0, 3) : next;
              setTeam(loaded);
              if (mode === "underground") {
                setBayTeams((prev) => {
                  const copy = prev.slice();
                  copy[activeBay] = loaded;
                  return copy;
                });
              }
              setOpenMember(0);
              setResult(raw);
              setError("");
            }}
            renderSprite={(id, shiny, alt) => <Sprite id={id} shiny={shiny} alt={alt} />}
            nameOf={nameOf}
            pct={pct}
            panelOpen={boxPanelOpen}
            onPanelOpen={setBoxPanelOpen}
            onCount={setBoxCount}
          />

          <section className="party-panel">
            <div className="party-head">
              <h2><i />Party{mode === "underground" ? " · Bay " + (activeBay + 1) : ""} <span>{Math.min(team.length, limit)} / {limit}</span></h2>
              <div className="party-actions">
                <button type="button" onClick={() => setTeam(mode === "underground" ? EXAMPLE.slice(0, 3) : EXAMPLE)}>Load example</button>
                <button type="button" onClick={() => setTeam([])}>Clear party</button>
              </div>
            </div>
            <div className="party-grid">
              {Array.from({ length: Math.max(limit, team.length) }, (_, index) => {
                const m = team[index];
                if (!m) return <div key={"empty-" + index} className="party-card empty"><span>{index + 1}</span><em>Empty</em></div>;
                const glow = TYPE_COLORS[DATA.dex.find((p) => p.id === m.id)?.types[0] || ""] || "#94a3b8";
                return (
                  <button
                    key={index}
                    type="button"
                    className={"party-card" + (selectedIndex === index ? " on" : "")}
                    style={{ ["--glow" as string]: glow }}
                    onClick={() => setOpenMember(index)}
                  >
                    <span className="party-slot">{index + 1}</span>
                    <span className="rank-badge">{m.rank === 0 ? "R0" : "R" + m.rank}</span>
                    <Sprite id={m.id} shiny={m.shiny} alt={nameOf(m.id)} />
                    <strong>{nameOf(m.id)}</strong>
                    <span>Lv.{m.level}</span>
                    <span>{m.taste ? TASTES.find((t) => t.value === m.taste)?.label.split(" ")[0] : "No taste"}</span>
                  </button>
                );
              })}
            </div>

            {selected ? (
              <div className="member-edit">
                <div className="member-line">
                  <strong>{nameOf(selected.id)}</strong>
                  <button type="button" className="linkish" onClick={() => { setSwapMode(true); setPick(" "); }}>Swap ⇄</button>
                  <label>Lv. <input type="number" value={String(selected.level)} onChange={(e) => updateMember(selectedIndex, { level: Number(e.target.value) })} /></label>
                  <select value={String(selected.rank)} onChange={(e) => updateMember(selectedIndex, { rank: Number(e.target.value) })}>
                    {["0", "1", "2", "3", "4", "5"].map((r) => <option key={r} value={r}>R{r}</option>)}
                  </select>
                  <label className="shiny-check">
                    <input type="checkbox" checked={selected.shiny} onChange={(e) => updateMember(selectedIndex, { shiny: e.target.checked })} />
                    Shiny
                  </label>
                  {selected.shiny ? (
                    <select value={String(selected.shinyBonus)} onChange={(e) => updateMember(selectedIndex, { shinyBonus: Number(e.target.value) })} aria-label="Shiny Dex bonus">
                      {[0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20].map((n) => <option key={n} value={String(n)}>+{n}%</option>)}
                    </select>
                  ) : null}
                  <select
                    className="taste-first"
                    value={selected.taste}
                    onChange={(e) => {
                      const v = e.target.value;
                      updateMember(selectedIndex, { taste: v, penalty: v ? PENALTY[v] : "" });
                    }}
                  >
                    {TASTES.map((t) => <option key={t.value || "none"} value={t.value}>{t.value ? t.label.replace(" (", " · ").replace(")", " ↑") : "No taste"}</option>)}
                  </select>
                  <button type="button" disabled={selectedIndex === 0} onClick={() => {
                    const next = [...team];
                    [next[selectedIndex - 1], next[selectedIndex]] = [next[selectedIndex], next[selectedIndex - 1]];
                    setTeam(next);
                    setOpenMember(selectedIndex - 1);
                  }}>↑</button>
                  <button type="button" disabled={selectedIndex === team.length - 1} onClick={() => {
                    const next = [...team];
                    [next[selectedIndex + 1], next[selectedIndex]] = [next[selectedIndex], next[selectedIndex + 1]];
                    setTeam(next);
                    setOpenMember(selectedIndex + 1);
                  }}>↓</button>
                  <button type="button" onClick={() => setTeam(team.filter((_, i) => i !== selectedIndex))}>×</button>
                </div>
                {pick || team.length < limit ? (
                  <div className="swap-box">
                    <input value={pick.trim()} onChange={(e) => setPick(e.target.value)} placeholder="Name or Pokédex number" />
                    <div className="swap-list">
                      {matches.map((p) => (
                        <button key={p.id} type="button" onClick={() => {
                          if (swapMode && selected) {
                            const next = [...team];
                            next[selectedIndex] = { ...selected, id: p.id, ban: [] };
                            setTeam(next);
                          } else if (team.length < limit) {
                            setTeam([...team, guideMember(p.id)]);
                          }
                          setPick("");
                          setSwapMode(false);
                        }}>
                          <Sprite id={p.id} alt={p.name} />
                          {p.name}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
                <button type="button" className="disclose" onClick={() => setMovesOpen((v) => !v)}>
                  {movesOpen ? "▾" : "▸"} Move settings
                </button>
                {movesOpen ? (
                  <div className="move-panel">
                    <p>Select moves to disable. Keep at least one damaging move.</p>
                    <div className="move-grid">
                      {selectedMoves.map((mv) => (
                        <button
                          key={mv}
                          type="button"
                          className={selected.ban.includes(mv) ? "banned" : ""}
                          onClick={() => updateMember(selectedIndex, { ban: selected.ban.includes(mv) ? selected.ban.filter((x) => x !== mv) : [...selected.ban, mv] })}
                        >
                          {moveName(mv)}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="swap-box">
                <input value={pick} onChange={(e) => setPick(e.target.value)} placeholder="Name or Pokédex number" />
                <div className="swap-list">
                  {matches.map((p) => (
                    <button key={p.id} type="button" onClick={() => setTeam([...team, guideMember(p.id)])}>
                      <Sprite id={p.id} alt={p.name} />
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          {mode === "duel" ? (
            <section className="mode-extra">
              <h2>Opponent team</h2>
              <input value={enemyPick} onChange={(e) => setEnemyPick(e.target.value)} placeholder="Name or Pokédex number" />
              {enemyMatches.map((p) => (
                <button key={p.id} type="button" onClick={() => setEnemies([...enemies, blank(p.id)])}>{p.name}</button>
              ))}
            </section>
          ) : null}

          {topMode === "elite" || topMode === "mega" || topMode === "chapterRaid" ? (
            <section className="damage-card" aria-label="Total damage to boss">
              <h2>Total damage to boss</h2>
              {result && nRuns ? (
                <>
                  <div className="damage-card-stats">
                    <div>
                      <span>Average per run</span>
                      <strong>{num(damage.reduce((sum, value) => sum + value, 0) / nRuns, 1)}</strong>
                    </div>
                    <div>
                      <span>% of boss HP</span>
                      <strong>{bossHp ? `${((damage.reduce((sum, value) => sum + value, 0) / nRuns / bossHp) * 100).toFixed(1)}%` : "—"}</strong>
                    </div>
                  </div>
                  <div className="damage-members">
                    <div className="damage-member-row damage-member-head" aria-hidden="true">
                      <span />
                      <span>Pokémon</span>
                      <span>Avg</span>
                      <span>Share</span>
                      <span>HP</span>
                    </div>
                    {team.slice(0, limit).map((member, index) => ({ member, index, avg: nRuns ? (damage[index] || 0) / nRuns : 0 }))
                      .sort((a, b) => b.avg - a.avg)
                      .map(({ member, index, avg }) => {
                        const total = damage.reduce((sum, value) => sum + value, 0) / nRuns;
                        const share = total ? (avg / total) * 100 : 0;
                        return (
                          <article key={index} className="damage-member-row">
                            <Sprite id={member.id} shiny={member.shiny} alt={nameOf(member.id)} />
                            <strong>{nameOf(member.id)}</strong>
                            <span>{num(avg, 1)}</span>
                            <span>{share.toFixed(1)}%</span>
                            <span>{bossHp ? `${((avg / bossHp) * 100).toFixed(1)}%` : "—"}</span>
                            <i style={{ width: `${Math.min(100, share)}%` }} />
                          </article>
                        );
                      })}
                  </div>
                </>
              ) : (
                <p>Run Simulate to see the total damage to the boss.</p>
              )}
            </section>
          ) : null}

          <div className="sim-bar">
            <label>Trials
              <select value={runs} onChange={(e) => setRuns(e.target.value)}>
                <option value="100">100</option>
                <option value="1000">1,000</option>
                <option value="10000">10,000</option>
              </select>
            </label>
            <label>Random seed
              <input type="number" value={seed} onChange={(e) => setSeed(e.target.value)} />
            </label>
            <button type="button" className="simulate" onClick={simulate} disabled={busy || !sim}>
              {busy ? "Simulating…" : "▶ Simulate"}
            </button>
          </div>
          {error ? <div className="callout warn">{error}</div> : null}

          <button type="button" className="disclose rules" onClick={() => setRulesOpen((v) => !v)}>
            {rulesOpen ? "▾" : "▸"} Rules and limitations · v0.6.342
          </button>
          {rulesOpen ? (
            <div className="rules-body">
              <p>Base catch chance on a win is 3/255 (about 1.18%). Stalemates compare remaining HP as a share of team maximum HP, including fainted members.</p>
              <p>This simulator uses live game 0.6.41 battle data. Taste bonuses, shiny Dex bonus, and disabled moves follow the same setup as the guide tool.</p>
            </div>
          ) : null}

          {bayResults.length ? (
            <section className="bay-results" aria-label="Underground bay results">
              {bayResults.map((row) => {
                const depthRow = row.result.depth && typeof row.result.depth === "object" ? row.result.depth as Record<string, number> : null;
                return (
                  <button
                    key={row.bay}
                    type="button"
                    className={activeBay === row.bay ? "on" : ""}
                    onClick={() => {
                      selectBay(row.bay);
                      setResult(row.result);
                    }}
                  >
                    <strong>Bay {row.bay + 1}</strong>
                    <span>{caveLabel(row.cave)}</span>
                    <span>Floor {row.floor}</span>
                    <span>{depthRow ? "Median floor " + num(depthRow.median) : "Clear " + pct(typeof row.result.rate === "number" ? row.result.rate : 0)}</span>
                  </button>
                );
              })}
            </section>
          ) : null}

          {result ? (
            <section className="results">
              <div className="results-head">
                <h2>{modeLabel} · {mode === "underground" ? caveLabel(bayCaves[activeBay] || target) : opponentLabel} · {stageLabel}</h2>
                <span>{nRuns} trials</span>
                <button type="button" onClick={() => setBaseline(rate)}>Set baseline</button>
              </div>
              <p className="result-chips">
                <span>{meta.night ? "Night" : "Day"}</span>
                <span>{weatherLabel}</span>
                <span>Seed {seed}</span>
                <span>Auto-switch on</span>
                {baseline != null ? <span>Baseline {pct(baseline)}</span> : null}
              </p>
              <div className="result-main">
                <div className="donut" style={{ ["--p" as string]: String(Math.round(rate * 1000) / 10) }}>
                  <span>{rateLabel}</span>
                  <strong>{pct(rate)}</strong>
                </div>
                <div><span>Wins / losses</span><strong>{wins} / {nRuns - wins}</strong></div>
                <div><span>Avg. damage</span><strong>{num(avgDamage, 0)}</strong></div>
                <div><span>Avg. rounds per attempt</span><strong>{num(avgTurns)}</strong></div>
                <div><span>Avg. fainted</span><strong>{num(avgFainted, 2)}</strong></div>
              </div>
              <div className="result-catch">
                <div><span>Base catch rate</span><strong>{(catchRate * 100).toFixed(4)}%</strong></div>
                <div><span>Time per attempt (4×)</span><strong>{formatClock(seconds)}</strong></div>
                <div><span>Expected attempts to catch</span><strong>{num(attempts)}</strong></div>
                <div><span>Expected total battle time to catch</span><strong>{formatClock(totalSeconds)}</strong></div>
              </div>
              <button type="button" className="disclose" onClick={() => setSetupOpen((v) => !v)}>
                {setupOpen ? "▾" : "▸"} Check battle setup
              </button>
              {setupOpen ? (
                <div className="setup-check">
                  <div className="setup-grid">
                    {team.slice(0, limit).map((m, i) => <span key={i}>{nameOf(m.id)} Lv.{m.level} R{m.rank}</span>)}
                  </div>
                  <p>The base rate is the chance of catching after a win without bonuses. Attempts assume independent runs with no pity guarantee.</p>
                  {interval ? <p>95% interval {pct(interval[0])} – {pct(interval[1])}.</p> : null}
                  {depth ? <p>Floor estimate: mean {num(depth.mean)}, median {num(depth.median)}.</p> : null}
                  {log.length ? (
                    <div className="table-wrap">
                      <table>
                        <thead><tr><th>Side</th><th>Attacker</th><th>Move</th><th>Damage</th><th>HP after</th></tr></thead>
                        <tbody>
                          {log.slice(0, 12).map((row, i) => (
                            <tr key={i}>
                              <td>{row.foe ? "Opponent" : "Team"}</td>
                              <td>{nameOf(row.from)}</td>
                              <td>{row.move ? moveName(row.move) : "—"}</td>
                              <td>{row.dmg}</td>
                              <td>{row.hp ?? "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null}
                  <p>{sampleWin == null ? "" : sampleWin ? "The sample battle is a win." : "The sample battle is a loss."}</p>
                </div>
              ) : null}
              <p className="result-foot">Avg. rounds per win {num(avgWinTurns, 2)}　Damage range {num(typeof result.min === "number" ? result.min : null, 0)}–{num(typeof result.max === "number" ? result.max : null, 0)}</p>
              <div className="member-results">
                {memberDamage.map((value, i) => {
                  const m = team[i];
                  if (!m) return null;
                  return (
                    <article key={i}>
                      <Sprite id={m.id} shiny={m.shiny} alt={nameOf(m.id)} />
                      <div>
                        <strong>{nameOf(m.id)}</strong>
                        <span>Lv.{m.level} · {m.taste ? "Taste" : "No taste"}</span>
                        <span>Avg. damage {num(value, 0)}</span>
                      </div>
                      <b>{m.rank === 0 ? "R0" : "R" + m.rank}</b>
                      <p><span>Share {((value / damageTotal) * 100).toFixed(1)}%</span><span>Survival {nRuns ? ((alive[i] || 0) / nRuns * 100).toFixed(1) : "0.0"}%</span></p>
                      <i style={{ width: `${Math.min(100, (value / damageTotal) * 100)}%` }} />
                    </article>
                  );
                })}
              </div>
            </section>
          ) : null}

          <p className="tool-foot">Game v0.6.41 · Site v1.4.1 · Data updated 2026-12-31</p>
        </main>
      </div>
    </div>
  );
}
