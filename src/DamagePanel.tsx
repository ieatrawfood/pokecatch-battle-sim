import { useEffect, useMemo, useState, type ReactNode } from "react";
import { loadStoredBox, monToMember } from "./box-module";
import type { DamageCalcResult, DamageMove, Member, SimApi } from "./types";

type Choice = { key: string; label: string; member: Member; source: "party" | "box" };

function rangeText(min?: number, max?: number) {
  if (min == null || max == null) return "—";
  return min === max ? String(min) : `${min}–${max}`;
}

function pctText(min?: number, max?: number) {
  if (min == null || max == null) return "—";
  const a = (min * 100).toFixed(1);
  const b = (max * 100).toFixed(1);
  return a === b ? `${a}%` : `${a}–${b}%`;
}

export function DamagePanel({
  sim,
  request,
  team,
  boxTick,
  result,
  moveName,
  nameOf,
  renderSprite,
}: {
  sim: SimApi | null;
  request: Record<string, unknown> | null;
  team: Member[];
  boxTick: number;
  result: Record<string, unknown> | null;
  moveName: (key: string) => string;
  nameOf: (id: number) => string;
  renderSprite: (id: number, shiny: boolean, alt: string) => ReactNode;
}) {
  const [attacker, setAttacker] = useState("party-0");
  const boxMons = useMemo(() => loadStoredBox()?.mons ?? [], [boxTick]);
  const choices = useMemo<Choice[]>(() => {
    const party = team.map((member, index) => ({
      key: `party-${index}`,
      label: `Slot ${index + 1} · ${nameOf(member.id)}`,
      member,
      source: "party" as const,
    }));
    const box = boxMons.map((mon) => ({
      key: `box-${mon.uid}`,
      label: `Box · ${nameOf(mon.id)} Lv.${mon.level}`,
      member: monToMember(mon),
      source: "box" as const,
    }));
    return [...party, ...box];
  }, [team, boxMons, nameOf]);

  useEffect(() => {
    if (!choices.some((choice) => choice.key === attacker)) setAttacker(choices[0]?.key || "");
  }, [choices, attacker]);

  const selected = choices.find((choice) => choice.key === attacker) || choices[0];
  const calc = useMemo(() => {
    if (!sim || !request || !selected) return null;
    try {
      if (selected.source === "party") return sim.damageCalc(request);
      return sim.damageCalc({ ...request, team: [selected.member] });
    } catch {
      return null;
    }
  }, [sim, request, selected]);

  const partyCalc = useMemo(() => {
    if (!sim || !request) return null;
    try {
      return sim.damageCalc(request);
    } catch {
      return null;
    }
  }, [sim, request]);

  const ally = calc?.allies[selected?.source === "party" ? Number(attacker.slice(6)) || 0 : 0];
  const nRuns = result && typeof result.n === "number" ? result.n : 0;
  const totals = result && Array.isArray(result.damage) ? (result.damage as number[]) : [];
  const perRun = totals.map((value) => (nRuns ? value / nRuns : 0));
  const shareTotal = perRun.reduce((sum, value) => sum + value, 0) || 1;

  return (
    <section className="damage-panel" aria-label="Damage calculator">
      <div className="damage-head">
        <h2>Damage calculator</h2>
        <span>{partyCalc ? `${nameOf(partyCalc.boss.id)} · ${partyCalc.boss.hp} HP` : "Waiting for the battle engine"}</span>
      </div>

      <div className="damage-block">
        <div className="damage-block-head">
          <h3>Your hits</h3>
          <label>
            Attacker
            <select value={selected?.key || ""} onChange={(event) => setAttacker(event.target.value)}>
              {choices.map((choice) => (
                <option key={choice.key} value={choice.key}>{choice.label}</option>
              ))}
            </select>
          </label>
        </div>
        {selected?.source === "box" ? <p className="damage-note">Box attackers are calculated on their own against this boss.</p> : null}
        {ally ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Move</th>
                  <th>Damage</th>
                  <th>Crit</th>
                  <th>Boss HP</th>
                  <th>Hits to KO</th>
                </tr>
              </thead>
              <tbody>
                {ally.moves.map((move) => (
                  <tr key={move.key}>
                    <td>{moveName(move.key)}</td>
                    {move.damage ? (
                      <>
                        <td>{rangeText(move.min, move.max)}</td>
                        <td>{rangeText(move.critMin, move.critMax)}</td>
                        <td>{pctText(move.hpMin, move.hpMax)}</td>
                        <td>{move.koBest == null ? "—" : move.koBest === move.koWorst ? move.koBest : `${move.koBest}–${move.koWorst}`}</td>
                      </>
                    ) : (
                      <td colSpan={4}>No damage</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="damage-note">Add a party member to calculate damage.</p>
        )}
      </div>

      <div className="damage-block">
        <h3>Boss hits</h3>
        {partyCalc ? <BossHitTable calc={partyCalc} team={team} moveName={moveName} nameOf={nameOf} renderSprite={renderSprite} /> : null}
      </div>

      <div className="damage-block">
        <h3>Fight breakdown</h3>
        {result && nRuns ? (
          <div className="damage-breakdown">
            {team.map((member, index) => (
              <article key={index}>
                {renderSprite(member.id, member.shiny, nameOf(member.id))}
                <div>
                  <strong>{nameOf(member.id)}</strong>
                  <span>Avg. damage {Math.round(perRun[index] || 0).toLocaleString()}</span>
                  <span>Share {(((perRun[index] || 0) / shareTotal) * 100).toFixed(1)}%</span>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="damage-note">Simulate to see each member’s average damage per run and share of the total.</p>
        )}
      </div>
    </section>
  );
}

function BossHitTable({
  calc,
  team,
  moveName,
  nameOf,
  renderSprite,
}: {
  calc: DamageCalcResult;
  team: Member[];
  moveName: (key: string) => string;
  nameOf: (id: number) => string;
  renderSprite: (id: number, shiny: boolean, alt: string) => ReactNode;
}) {
  const moveKeys = calc.bossHits[0]?.moves.map((move) => move.key) ?? [];
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Boss move</th>
            {team.map((member, index) => (
              <th key={index}>
                <span className="damage-member">{renderSprite(member.id, member.shiny, nameOf(member.id))}{nameOf(member.id)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {moveKeys.map((key) => (
            <tr key={key}>
              <td>{moveName(key)}</td>
              {calc.bossHits.map((row, index) => {
                const move: DamageMove | undefined = row.moves.find((item) => item.key === key);
                if (!move) return <td key={index}>—</td>;
                return (
                  <td key={index}>
                    <strong>{rangeText(move.min, move.max)}</strong>
                    <span>{pctText(move.hpMin, move.hpMax)}</span>
                    {move.ohko ? <em>{move.ohkoAlways ? "OHKO" : "Can OHKO"}</em> : null}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
