import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import {
  BOOKMARKLET_URL,
  MEGA_IDS,
  buildBestTeams,
  loadStoredBox,
  parseBoxInput,
  saveStoredBox,
  type BoxMon,
  type StoredBox,
  type TeamBuilderProgress,
  type TeamBuilderResult,
} from "./box-module";
import type { DexEntry, Member, SimApi } from "./types";

type PendingBox = { box: StoredBox; skipped: number; fmt: string };

export function MyBoxPanel({
  sim,
  dex,
  chart,
  mode,
  modeLabel,
  bossName,
  stageLabel,
  stageMode,
  limit,
  bossTypes,
  buildRequest,
  onLoadTeam,
  renderSprite,
  nameOf,
  pct,
  panelOpen,
  onPanelOpen,
  onCount,
}: {
  sim: SimApi | null;
  dex: DexEntry[];
  chart: Record<string, Record<string, number>>;
  mode: string;
  modeLabel: string;
  bossName: string;
  stageLabel: string;
  stageMode: boolean;
  limit: number;
  bossTypes: string[];
  buildRequest: () => Record<string, unknown> | string;
  onLoadTeam: (team: Member[], raw: Record<string, unknown>) => void;
  renderSprite: (id: number, shiny: boolean, alt: string) => ReactNode;
  nameOf: (id: number) => string;
  pct: (n: number) => string;
  panelOpen: boolean;
  onPanelOpen: (open: boolean) => void;
  onCount: (count: number) => void;
}) {
  const [platform, setPlatform] = useState<"desktop" | "android">("desktop");
  const [copied, setCopied] = useState(false);
  const [stored, setStored] = useState<StoredBox | null>(() => loadStoredBox());
  const [paste, setPaste] = useState("");
  const [pending, setPending] = useState<PendingBox | null>(null);
  const [boxError, setBoxError] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<TeamBuilderProgress | null>(null);
  const [results, setResults] = useState<TeamBuilderResult[]>([]);
  const [builderError, setBuilderError] = useState("");
  const cancelRef = useRef(false);
  const bookmarkRef = useRef<HTMLAnchorElement>(null);
  const dexMap = useMemo(() => new Map(dex.map((entry) => [entry.id, entry])), [dex]);
  const validIds = useMemo(() => new Set(dex.map((entry) => entry.id)), [dex]);

  useEffect(() => {
    bookmarkRef.current?.setAttribute("href", BOOKMARKLET_URL);
  }, [panelOpen, platform]);

  useEffect(() => {
    onCount(stored?.mons.length || 0);
  }, [stored, onCount]);

  function copyBookmark() {
    navigator.clipboard?.writeText(BOOKMARKLET_URL).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    }).catch(() => setBoxError("Could not copy the bookmark code."));
  }

  function checkText(text: string) {
    setBoxError("");
    try {
      const parsed = parseBoxInput(text, validIds);
      setPending({ box: parsed.box, skipped: parsed.skipped, fmt: parsed.detectedFormat });
    } catch (error) {
      setPending(null);
      setBoxError(error instanceof Error ? error.message : "Invalid JSON");
    }
  }

  function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => checkText(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => setBoxError("Read failed.");
    reader.readAsText(file);
    event.target.value = "";
  }

  function confirmImport() {
    if (!pending) return;
    saveStoredBox(pending.box);
    setStored(pending.box);
    setPending(null);
    setPaste("");
    setBoxError("");
    setResults([]);
    setBuilderError("");
  }

  function clearBox() {
    saveStoredBox(null);
    setStored(null);
    setPending(null);
    setResults([]);
    setBuilderError("");
    setProgress(null);
  }

  async function runBuilder() {
    if (!stored?.mons.length) {
      onPanelOpen(true);
      setBuilderError("Import your box first.");
      return;
    }
    if (!sim) {
      setBuilderError("Simulator is still loading.");
      return;
    }
    const req = buildRequest();
    if (typeof req === "string") {
      setBuilderError(req);
      return;
    }
    setBuilderError("");
    setResults([]);
    setBusy(true);
    cancelRef.current = false;
    try {
      const built = await buildBestTeams({
        box: stored.mons,
        baseReq: req,
        simMode: mode,
        teamLimit: limit,
        bossTypes,
        dexMap,
        chart,
        sim,
        finalRuns: 1000,
        seed: typeof req.seed === "number" ? req.seed : 2026,
        onProgress: setProgress,
        shouldCancel: () => cancelRef.current,
      });
      if (!cancelRef.current) setResults(built);
    } catch (error) {
      setBuilderError(error instanceof Error ? error.message : "Team builder failed.");
    }
    setBusy(false);
    setProgress(null);
  }

  const owned = stored?.mons ?? [];
  const filtered = owned.filter((mon) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return nameOf(mon.id).toLowerCase().includes(q) || String(mon.id) === q;
  });

  return (
    <>
    <section className="my-box" aria-label="Team Builder">
      <div className="my-box-head">
        <div className="my-box-toggle">
          <span>Team Builder</span>
          {stored ? <span className="my-box-count">{stored.mons.length} Pokémon</span> : <span className="my-box-empty">Not imported</span>}
        </div>
        {stored ? (
          <button type="button" className="my-box-primary" disabled={busy} onClick={() => { void runBuilder(); }}>
            {busy ? "Building…" : "Build best team"}
          </button>
        ) : (
          <button type="button" className="my-box-link" onClick={() => onPanelOpen(true)}>Open My Box to import</button>
        )}
      </div>
      {stored ? (
        <div className="my-box-body">
            <div className="my-box-card">
              <div className="my-box-card-head">
                <div>
                  <strong>Team Builder</strong>
                  <span className="my-box-meta"> {modeLabel} · {bossName}{stageMode ? ` (${stageLabel})` : ""} · max {limit}</span>
                </div>
                {busy ? (
                  <button type="button" className="my-box-secondary" onClick={() => { cancelRef.current = true; }}>Cancel</button>
                ) : (
                  <button type="button" className="my-box-primary" onClick={() => { void runBuilder(); }}>Find best teams</button>
                )}
              </div>
              {progress ? <div className="my-box-meta">{progress.phase}: {progress.done}/{progress.total}{progress.bestRate > 0 ? ` · best ${pct(progress.bestRate)}` : ""}</div> : null}
              {builderError ? <div className="my-box-error">{builderError}</div> : null}
              {results.map((result, index) => (
                <div key={result.uids.join("|")} className="my-box-result">
                  <div className="my-box-result-main">
                    <strong>#{index + 1} {result.medianFloor !== undefined ? `Fl.${Math.round(result.medianFloor)}` : mode === "worldboss" && result.avgDamage !== undefined ? `${Math.round(result.avgDamage)} dmg` : pct(result.winRate)}</strong>
                    <div className="my-box-team">
                      {result.team.map((member, memberIndex) => (
                        <span key={memberIndex}>
                          {renderSprite(member.id, member.shiny, nameOf(member.id))}
                          {nameOf(member.id)}{member.shiny ? " ★" : ""} R{member.rank}
                        </span>
                      ))}
                    </div>
                  </div>
                  <button type="button" className="my-box-primary" onClick={() => onLoadTeam(result.team, result.raw)}>Load this team</button>
                </div>
              ))}
            </div>
        </div>
      ) : builderError ? <div className="my-box-error" style={{ padding: "0 14px 10px" }}>{builderError}</div> : null}
    </section>
    {panelOpen ? (
      <div className="box-drawer-scrim" onClick={() => onPanelOpen(false)}>
        <aside className="box-drawer" role="dialog" aria-label="My Box" onClick={(event) => event.stopPropagation()}>
          <div className="box-drawer-head">
            <strong>My Box{stored ? ` (${stored.mons.length})` : ""}</strong>
            <button type="button" className="my-box-secondary" onClick={() => onPanelOpen(false)}>Close</button>
          </div>
          <div className="my-box-body">
          <div className="my-box-card">
            <div className="my-box-card-head">
              <strong>1. Export from Poke&apos;Catch (read-only bookmark)</strong>
              <div className="my-box-tabs">
                <button type="button" className={platform === "desktop" ? "on" : ""} onClick={() => setPlatform("desktop")}>Desktop</button>
                <button type="button" className={platform === "android" ? "on" : ""} onClick={() => setPlatform("android")}>Android</button>
              </div>
            </div>
            {platform === "desktop" ? (
              <div className="my-box-copy">
                <div className="my-box-row">
                  <a ref={bookmarkRef} className="bookmarklet-link" draggable href="#export-my-box">Export My Box</a>
                  <button type="button" className="my-box-primary" onClick={copyBookmark}>{copied ? "Copied bookmark code!" : "Copy bookmark code"}</button>
                  <span>Drag <strong>Export My Box</strong> to your bookmarks bar, or copy the code, right-click the bookmarks bar, choose <strong>Add page…</strong>, name it <strong>Export My Box</strong>, and paste the code as the URL.</span>
                </div>
                <div>Open <strong>pokecatch-online.app</strong> and click the bookmark to download <code>pokecatch-box.json</code>.</div>
                <div>Import the file below, check the count, and confirm. The bookmarklet only reads the save and downloads the box file.</div>
              </div>
            ) : (
              <div className="my-box-copy">
                <div>
                  <button type="button" className="my-box-primary" onClick={copyBookmark}>{copied ? "Copied!" : "Copy bookmark code"}</button>
                  {" "}Create a bookmark named <strong>Export My Box</strong> and paste the code as its URL.
                </div>
                <div>Open <strong>pokecatch-online.app</strong>, type <code>Export My Box</code> in the address bar, tap it to download <code>pokecatch-box.json</code>, then import below.</div>
              </div>
            )}
          </div>

          <div className="my-box-card">
            <strong>2. Import pokecatch-box.json (our bookmark or guide export)</strong>
            <div className="my-box-row">
              <label className="my-box-file">
                Choose JSON file
                <input type="file" accept=".json,application/json" onChange={onFile} />
              </label>
              <span>or paste JSON</span>
            </div>
            <div className="my-box-paste">
              <textarea value={paste} onChange={(event) => setPaste(event.target.value)} placeholder="Paste pokecatch-box.json…" rows={2} />
              <button type="button" className="my-box-secondary" onClick={() => checkText(paste)}>Check JSON</button>
            </div>
            {boxError ? <div className="my-box-error">{boxError}</div> : null}
            {pending ? (
              <div className="my-box-confirm">
                <div>
                  <strong>Found {pending.box.mons.length} Pokémon</strong>
                  <span> ({pending.box.mons.filter((mon) => mon.shiny).length} shiny · {pending.box.mons.filter((mon) => mon.rank >= 5).length} R5 · {pending.fmt}{pending.skipped ? ` · ${pending.skipped} skipped` : ""})</span>
                </div>
                <div className="my-box-row">
                  <button type="button" className="my-box-primary" onClick={confirmImport}>Confirm import</button>
                  <button type="button" className="my-box-secondary" onClick={() => setPending(null)}>Cancel</button>
                </div>
              </div>
            ) : null}
          </div>

          {stored ? (
            <div className="my-box-card">
              <div className="my-box-card-head">
                <div>
                  <strong>Owned ({stored.mons.length})</strong>
                  <span className="my-box-meta"> · {stored.mons.filter((mon) => mon.shiny).length} shiny · {stored.mons.filter((mon) => mon.rank >= 5).length} R5 · {stored.mons.filter((mon) => MEGA_IDS.has(mon.id)).length} Megas</span>
                </div>
                <div className="my-box-row">
                  <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter…" aria-label="Filter owned Pokémon" />
                  <button type="button" className="my-box-secondary" onClick={clearBox}>Clear</button>
                </div>
              </div>
              <div className="my-box-grid">
                {filtered.slice(0, 120).map((mon: BoxMon) => (
                  <div key={mon.uid} className="my-box-mon">
                    {renderSprite(mon.id, mon.shiny, nameOf(mon.id))}
                    <div>
                      <div>{nameOf(mon.id)}{mon.shiny ? " ★" : ""}</div>
                      <div className="my-box-meta">Lv.{mon.level} · R{mon.rank}{mon.source ? ` · ${mon.source}` : ""}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          </div>
        </aside>
      </div>
    ) : null}
    </>
  );
}
