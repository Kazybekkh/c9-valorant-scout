"use client";

import { useEffect, useId, useState } from "react";
import { Activity, ArrowUpRight, ChevronDown, Clock3, Cloud, Crosshair, Database, Flag, Layers3, MapPinned, Radar, ScanLine, Shield, Target } from "lucide-react";
import { groupOperatorLocations, maps, mapViewBox, type ScoutMap } from "../lib/maps";
import { oppositeSide, readFilters, updateFilterUrl, type Filters } from "../lib/filters";
import { abilities, opponents, roundPhases, summarizeOperator, summarizeUtility, type Ability, type RoundPhase, type ScoutData } from "../lib/scouting";

const views = [
  { id: "utility", name: "Opponent utility", icon: Layers3 },
  { id: "operator", name: "Operator profile", icon: Crosshair },
  { id: "cloud9", name: "Cloud9 predictability", icon: Shield },
] as const;
const abilityKeys = Object.keys(abilities) as Ability[];
const phaseKeys = Object.keys(roundPhases) as RoundPhase[];
const minPatternRounds = 5;
type OperatorPoint = ReturnType<typeof summarizeOperator>["points"][number];
const countLabel = (count: number) => `Based on ${count} ${count === 1 ? "round" : "rounds"}`;
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
const timeRange = (start: number, end: number | null) => end === null ? `${clock(start)}+` : `${clock(start)}–${clock(end)}`;

function TacticalMap({ map, utilityPoints, operatorPoints }: { map: ScoutMap; utilityPoints: { x: number; y: number }[]; operatorPoints?: OperatorPoint[] }) {
  const detailsId = useId();
  const [selected, setSelected] = useState<number | null>(null);
  const groups = operatorPoints ? groupOperatorLocations(operatorPoints) : [];
  const selectedGroup = selected === null ? undefined : groups[selected];
  const selectedSetups = selectedGroup ? [...selectedGroup.setups].sort((a, b) => a.second - b.second) : [];
  const { width, height } = mapViewBox;

  return (
    <>
      <div className="map-stage">
        <div className="map-tag mono"><span /> {map.name.toUpperCase()} / SCHEMATIC</div>
        <svg className="compass" viewBox="0 0 32 43" aria-hidden="true">
          <text x="16" y="10" textAnchor="middle">N</text><path d="M16 15L24 34L16 29L8 34Z" />
        </svg>
        <div className="map-plot">
          <svg viewBox={`0 0 ${width} ${height}`} className="field" role="img" aria-label={`${map.name} schematic with ${operatorPoints ? `${operatorPoints.length} Operator setups` : `${utilityPoints.length} utility placements`}`}>
            <defs>
              <radialGradient id="heat">
                <stop offset="0%" stopColor="#ffce81" stopOpacity=".62" />
                <stop offset="42%" stopColor="#ff9252" stopOpacity=".4" />
                <stop offset="100%" stopColor="#ff663b" stopOpacity="0" />
              </radialGradient>
            </defs>
            <path className="map-outline" d={map.outline} />
            {map.rooms.map((room) => <path key={room} className="map-room" d={room} />)}
            {!operatorPoints && utilityPoints.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="22" fill="url(#heat)" />)}
            {Object.entries(map.zones).map(([key, zone]) => {
              const site = /Site$/.test(key);
              return <g key={key} className={site ? "site" : "map-label"}>
                {site && <rect x={zone.x - 12} y={zone.y - 12} width="24" height="24" rx="4" />}
                <text x={zone.x} y={site ? zone.y + 4 : zone.y - 13} textAnchor="middle">{site ? key[0].toUpperCase() : zone.name.toUpperCase()}</text>
              </g>;
            })}
          </svg>
          {groups.map(({ x, y, setups }, index) => {
            const areas = [...new Set(setups.map((setup) => map.zones[setup.zone].name))].join(" and ");
            const kills = setups.filter((setup) => setup.kill).length;
            const label = setups.length === 1
              ? `${areas}: setup at ${clock(setups[0].second)} elapsed${kills ? ", kill recorded" : ""}`
              : `${areas}: ${setups.length} setups${kills ? `, ${kills} with a kill` : ""}`;
            return <button key={`${x},${y}`} type="button"
              className={`op-marker mono ${kills ? "marker-kill" : ""}`}
              style={{ left: `${x / width * 100}%`, top: `${y / height * 100}%` }}
              aria-label={label} aria-controls={detailsId} aria-expanded={selected === index}
              onFocus={() => setSelected(index)} onClick={() => setSelected(index)}>
              <span aria-hidden="true">{setups.length > 1 ? setups.length : "•"}</span>
            </button>;
          })}
        </div>
        <span className="map-scale mono" aria-hidden="true">MAP VIEW / 01</span>
      </div>
      {groups.length > 0 && <section className="marker-details" id={detailsId} aria-label="Operator setup details">
        <span className="sr-only" role="status">{selectedGroup
          ? `${selectedSetups.length} setup times near ${map.zones[selectedSetups[0].zone].name} are listed below the map.`
          : ""}</span>
        {selectedGroup ? <>
          <h3>{selectedSetups.length} {selectedSetups.length === 1 ? "setup" : "setups"} at this spot</h3>
          <span className="round-tag mono">{countLabel(new Set(selectedSetups.map((setup) => setup.roundId)).size)}</span>
          <ul>
            {selectedSetups.map((setup, index) => <li key={index}>
              <span className="mono">{clock(setup.second)} elapsed</span>
              <span>{map.zones[setup.zone].name}</span>
              <span>{setup.kill ? "Kill recorded" : "Setup only"}</span>
            </li>)}
          </ul>
        </> : <p>Focus or tap a marker to see setup times. Numbered markers group nearby setups.</p>}
      </section>}
    </>
  );
}

function PatternEvidence({ count }: { count: number }) {
  return <div className="pattern-evidence">
    <span className="round-tag mono">{countLabel(count)}</span>
    {count < minPatternRounds && <p className="sample-caveat"><strong>Small sample:</strong> fewer than {minPatternRounds} rounds. Treat this as a lead, not a reliable pattern.</p>}
  </div>;
}

function Tendencies({ rows, map, own }: { rows: ReturnType<typeof summarizeUtility>["tendencies"]; map: ScoutMap; own: boolean }) {
  return (
    <aside className="panel tendencies">
      <div className="panel-heading">
        <div className="eyebrow"><Flag size={13} /> {own ? "SELF REVIEW" : "COUNTERPLAY"}</div>
        <h2>{own ? "Predictable habits" : "Top tendencies"}</h2>
        <p>{own ? "Repeated Cloud9 setups an opponent could pre-clear." : "Most repeated placements and how to play against them."}</p>
      </div>
      {rows.length === 0 && <p className="empty">No repeated placements for these filters.</p>}
      <ol className="tendency-list">
        {rows.map((row, index) => {
          const ability = abilities[row.ability];
          return <li key={`${row.ability}:${row.zone}`}>
            <span className="tendency-index mono">{String(index + 1).padStart(2, "0")}</span>
            <div>
              <div className="tendency-category mono">{ability.agent} / {ability.name}</div>
              <h3>{map.zones[row.zone].name}</h3>
              <PatternEvidence count={row.roundCount} />
              <p>{own ? `Vary the ${ability.name.toLowerCase()} position at ${map.zones[row.zone].name}, or skip it occasionally to punish a pre-clear.` : ability.counter}</p>
            </div>
          </li>;
        })}
      </ol>
    </aside>
  );
}

function OperatorTiming({ summary, map, phase }: { summary: ReturnType<typeof summarizeOperator>; map: ScoutMap; phase: RoundPhase }) {
  const highest = Math.max(1, ...summary.bins.map((bin) => bin.setupCount));
  const topZone = summary.zones[0];
  const holdTimes = summary.points.filter((point) => point.zone === topZone?.zone).map((point) => point.second);
  return (
    <aside className="panel tendencies">
      <div className="panel-heading">
        <div className="eyebrow"><Clock3 size={13} /> ROUND TIMING</div>
        <h2>When the Operator sets up</h2>
        <p>Elapsed time after the barriers drop{phase === "all" ? "." : ` · ${roundPhases[phase].name.toLowerCase()} round only.`}</p>
      </div>
      <ul className="time-list">
        {summary.bins.map((bin) => <li key={bin.start}>
          <div className="time-line"><span className="mono">{timeRange(bin.start, bin.end)}</span><strong>{bin.setupCount} {bin.setupCount === 1 ? "setup" : "setups"}</strong></div>
          <div className="bar-track" aria-hidden="true"><div style={{ width: `${bin.setupCount / highest * 100}%` }} /></div>
          <span className="time-rounds mono">{countLabel(bin.roundCount)}</span>
        </li>)}
      </ul>
      {topZone && <div className="operator-counter">
        <div className="eyebrow"><Target size={13} /> {topZone.roundCount > 1 ? "MOST REPEATED HOLD" : "OBSERVED HOLD"}</div>
        <h3>{map.zones[topZone.zone].name}</h3>
        <PatternEvidence count={topZone.roundCount} />
        <p>Observed {Math.min(...holdTimes) === Math.max(...holdTimes) ? `at ${clock(holdTimes[0])}` : `between ${clock(Math.min(...holdTimes))} and ${clock(Math.max(...holdTimes))}`} elapsed.</p>
        <p>Smoke the sightline before crossing, or pressure another lane to force the Operator to move.</p>
      </div>}
    </aside>
  );
}

export default function Dashboard({ matchups, initialFilters }: { matchups: Record<string, ScoutData>; initialFilters: Filters }) {
  const [filters, setFilters] = useState(initialFilters);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    function sync() {
      const { searchParams } = new URL(window.location.href);
      setFilters(readFilters((key) => searchParams.get(key)));
    }
    sync();
    setReady(true);
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  function change<K extends keyof Filters>(key: K, value: Filters[K]) {
    if (!ready || filters[key] === value) return;
    const next = { ...filters, [key]: value };
    window.history.pushState(null, "", updateFilterUrl(new URL(window.location.href), next));
    setFilters(next);
  }

  const { opponent: opponentId, map: mapName, side, phase, tab: view, utility: ability } = filters;
  const opponent = opponents.find((team) => team.id === opponentId) ?? opponents[0];
  const map = maps.find((item) => item.name === mapName) ?? maps[0];
  const data = matchups[`${opponent.id}:${map.name}`];
  const rounds = data.rounds.filter((round) => side === "all" || round.side === side);
  const utility = summarizeUtility(rounds, "opponent", ability, phase);
  const own = summarizeUtility(rounds, "cloud9", ability, phase);
  const operator = summarizeOperator(rounds, phase);
  const isOperator = view === "operator";
  const isOwn = view === "cloud9";
  const current = isOperator ? operator : isOwn ? own : utility;
  const c9Wins = rounds.filter((round) => round.winner === "cloud9").length;
  const trackedPlayer = operator.points[0]?.player ?? opponent.sniper;

  return (
    <>
      <header className="topbar">
        <div className="frame top-inner">
          <div className="brand"><div className="brand-mark"><Cloud size={23} strokeWidth={2.2} /></div><div><strong>SCOUT DESK</strong><span className="mono">CLOUD9 / VALORANT</span></div></div>
          <span className={`source mono ${data.source === "sample" ? "sample" : ""}`}><Database size={13} /> {data.source === "sample" ? "Sample data" : "Match data"}</span>
        </div>
      </header>

      <main className="frame main">
        <section className="hero" aria-labelledby="scouting-title">
          <div className="relative z-10">
            <div className="eyebrow"><Radar size={15} /> VALORANT SCOUTING / CATEGORY 01</div>
            <h1 id="scouting-title">Scouting dashboard</h1>
            <p>See where opponents set utility, when they post with the Operator, and which Cloud9 habits they could read.</p>
          </div>
          <div className="hero-reticle" aria-hidden="true"><ScanLine size={184} strokeWidth={0.35} /><Crosshair size={114} strokeWidth={0.5} /></div>
        </section>

        <section className="filters" aria-label="Scouting filters">
          <label className="filter"><span className="mono">OPPONENT</span><span className="filter-control"><Target size={16} /><select disabled={!ready} value={opponentId} onChange={(event) => change("opponent", event.target.value)}>
            {opponents.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
          </select><ChevronDown size={15} /></span></label>
          <label className="filter"><span className="mono">MAP</span><span className="filter-control"><MapPinned size={16} /><select disabled={!ready} value={mapName} onChange={(event) => change("map", event.target.value)}>
            {maps.map((item) => <option key={item.name}>{item.name}</option>)}
          </select><ChevronDown size={15} /></span></label>
          <label className="filter"><span className="mono">{isOwn ? "CLOUD9 SIDE" : "OPPONENT SIDE"}</span><span className="filter-control"><Shield size={16} />
            <select disabled={!ready} value={isOwn ? oppositeSide(side) : side} onChange={(event) => {
              const selectedSide = event.target.value as Filters["side"];
              change("side", isOwn ? oppositeSide(selectedSide) : selectedSide);
            }}>
            <option value="all">Both sides</option><option value="attack">Attack</option><option value="defense">Defense</option>
          </select><ChevronDown size={15} /></span></label>
          <label className="filter"><span className="mono">ROUND TIME</span><span className="filter-control"><Clock3 size={16} /><select disabled={!ready} value={phase} onChange={(event) => change("phase", event.target.value as RoundPhase)}>
            {phaseKeys.map((key) => {
              const { name, start, end } = roundPhases[key];
              return <option key={key} value={key}>{key === "all" ? name : `${name} · ${timeRange(start, end)}`}</option>;
            })}
          </select><ChevronDown size={15} /></span></label>
          <div className="round-total"><Activity size={19} /><div><strong>{rounds.length}</strong><span className="mono">ROUNDS IN VIEW</span></div></div>
        </section>

        <nav className="view-nav" aria-label="Scouting views">
          {views.map(({ id, name, icon: Icon }) => <button key={id} type="button" disabled={!ready} aria-pressed={view === id} onClick={() => change("tab", id)}><Icon size={16} /> {name}</button>)}
        </nav>

        <div className="workspace">
          <section className="panel map-panel">
            <div className="panel-heading map-heading">
              <div>
                <div className="eyebrow"><MapPinned size={13} /> {map.name.toUpperCase()} / {isOwn ? "C9" : opponent.short}</div>
                <h2>{isOperator ? "Operator positions" : isOwn ? "Cloud9 utility heatmap" : "Utility heatmap"}</h2>
                <p>{isOperator ? trackedPlayer : isOwn ? "Where Cloud9 places sentinel utility." : "Where opponents place sentinel utility."}</p>
              </div>
              <span className="round-tag mono">{countLabel(current.roundCount)}</span>
            </div>
            {!isOperator && <div className="ability-filter" aria-label="Filter utility by ability">
              <button type="button" disabled={!ready} aria-pressed={ability === "all"} onClick={() => change("utility", "all")}>All utility</button>
              {abilityKeys.map((key) => <button key={key} type="button" disabled={!ready} aria-pressed={ability === key} onClick={() => change("utility", key)} title={abilities[key].agent}>{abilities[key].name}</button>)}
            </div>}
            <TacticalMap key={`${opponent.id}:${mapName}:${side}:${phase}:${view}`} map={map}
              utilityPoints={isOwn ? own.points : utility.points} operatorPoints={isOperator ? operator.points : undefined} />
            {current.points.length === 0 && <p className="empty">No {isOperator ? "Operator setups" : "utility placements"} for these filters.</p>}
            <div className="map-footer">
              <div className="legend">
                {isOperator ? <><span><i className="legend-setup" /> Setup location</span><span><i className="legend-kill" /> Location with kill</span></> :
                  <><span>Low</span><i className="legend-heat" /><span>High density</span></>}
              </div>
              <span>{current.points.length} {isOperator ? current.points.length === 1 ? "setup" : "setups" : current.points.length === 1 ? "placement" : "placements"}</span>
            </div>
          </section>
          {isOperator ? <OperatorTiming summary={operator} map={map} phase={phase} /> :
            <Tendencies rows={(isOwn ? own : utility).tendencies.filter((row) => row.roundCount > 1).slice(0, 3)} map={map} own={isOwn} />}
        </div>

        <footer className="data-note"><Database size={16} /><p>{data.source === "sample" ? <><strong>Sample telemetry only.</strong> Rounds and placements are simulated, not actual team tendencies. Maps are schematic.</> : "Each pattern counts distinct rounds, not events."}</p>
          <span className="mono">C9 WON {c9Wins} / {rounds.length} <ArrowUpRight size={13} /></span></footer>
      </main>
    </>
  );
}
