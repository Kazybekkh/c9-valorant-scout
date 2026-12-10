"use client";

import { useEffect, useId, useState } from "react";
import { Activity, ChevronDown, Clock3, Cloud, Crosshair, Database, Flag, Layers3, MapPinned, Radar, ScanLine, Shield, Target } from "lucide-react";
import { groupMapLocations, maps, mapViewBox, type ScoutMap } from "../lib/maps";
import { oppositeSide, readFilters, updateFilterUrl, type Filters } from "../lib/filters";
import { counterplay } from "../lib/coaching";
import { abilities, habitImpact, operatorMobility, opponents, roundPhases, summarizeOperator, summarizeUtility, type Ability, type Round, type RoundPhase, type ScoutData } from "../lib/scouting";

const views = [
  { id: "utility", name: "Opponent utility", icon: Layers3 },
  { id: "operator", name: "Operator profile", icon: Crosshair },
  { id: "cloud9", name: "Cloud9 predictability", icon: Shield },
] as const;
const abilityKeys = Object.keys(abilities) as Ability[];
const phaseKeys = Object.keys(roundPhases) as RoundPhase[];
const minPatternRounds = 5;
type OperatorPoint = ReturnType<typeof summarizeOperator>["points"][number];
type UtilityPoint = ReturnType<typeof summarizeUtility>["points"][number];
type Tendency = ReturnType<typeof summarizeUtility>["tendencies"][number];
type Callout = keyof ScoutMap["zones"];
const countLabel = (count: number) => `Based on ${count} ${count === 1 ? "round" : "rounds"}`;
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
const timeRange = (start: number, end: number | null) => end === null ? `${clock(start)}+` : `${clock(start)}–${clock(end)}`;
const zoneName = (map: ScoutMap, zone: Callout) => (map.zones[zone] ?? map.zones.mid).name;
const rate = (hits: number, total: number) => total ? `${Math.round(100 * hits / total)}%` : "—";

function TacticalMap({ map, utilityPoints, operatorPoints, focusedZone }: {
  map: ScoutMap; utilityPoints: UtilityPoint[]; operatorPoints?: OperatorPoint[]; focusedZone?: Callout;
}) {
  const detailsId = useId();
  const [selected, setSelected] = useState<number | null>(null);
  const groups = groupMapLocations<OperatorPoint | UtilityPoint>(operatorPoints ?? utilityPoints);
  const selectedGroup = selected === null ? undefined : groups[selected];
  const selectedSetups = selectedGroup ? [...selectedGroup.setups].sort((a, b) => a.second - b.second) : [];
  const { width, height } = mapViewBox;
  const highlight = focusedZone ? map.zones[focusedZone] : undefined;
  const eventWord = operatorPoints ? "setup" : "placement";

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
              {abilityKeys.map((key) => <radialGradient id={`${detailsId}-${key}`} key={key}>
                <stop offset="0%" stopColor={abilities[key].color} stopOpacity=".72" />
                <stop offset="42%" stopColor={abilities[key].color} stopOpacity=".36" />
                <stop offset="100%" stopColor={abilities[key].color} stopOpacity="0" />
              </radialGradient>)}
            </defs>
            <path className="map-outline" d={map.outline} />
            {map.rooms.map((room) => <path key={room} className="map-room" d={room} />)}
            {!operatorPoints && utilityPoints.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="22" fill={`url(#${detailsId}-${p.ability})`}>
              <title>{`${abilities[p.ability].agent} ${abilities[p.ability].name} · ${zoneName(map, p.zone)} · ${clock(p.second)} elapsed`}</title>
            </circle>)}
            {operatorPoints?.map((p, i) => p.sightline && <line key={i} className={`sightline ${p.openingPick ? "line-opening" : p.kill ? "line-kill" : ""}`}
              x1={p.x} y1={p.y} x2={p.sightline.x} y2={p.sightline.y}>
              <title>{`${zoneName(map, p.zone)} · ${clock(p.second)} elapsed`}</title>
            </line>)}
            {highlight && <circle className="zone-highlight" cx={highlight.x} cy={highlight.y} r="27" />}
          </svg>
          <svg viewBox={`0 0 ${width} ${height}`} className="map-annotations" aria-hidden="true">
            {[...Object.entries(map.zones), ...(map.landmarks ?? []).map((landmark) => [landmark.name, landmark] as const)].map(([key, zone]) => {
              const site = /Site$/.test(key);
              const label = zone.label ?? { x: zone.x, y: zone.y - (operatorPoints ? 17 : 13) };
              const active = key === focusedZone ? " callout-active" : "";
              return <g key={key} className={(site ? "site" : "map-label") + active}>
                {site && <rect x={zone.x - 12} y={zone.y - 12} width="24" height="24" rx="4" />}
                <text x={site ? zone.x : label.x} y={site ? zone.y + 4 : label.y} textAnchor="middle">{site ? key[0].toUpperCase() : zone.name.toUpperCase()}</text>
              </g>;
            })}
          </svg>
          {groups.map(({ x, y, setups }, index) => {
            const areas = [...new Set(setups.map((setup) => zoneName(map, setup.zone)))].join(" and ");
            const kills = setups.filter((setup) => setup.kind === "operator" && setup.kill).length;
            const openings = setups.filter((setup) => setup.kind === "operator" && setup.openingPick).length;
            const roundCount = new Set(setups.map((setup) => setup.roundId)).size;
            const label = setups.length === 1
              ? `${areas}: ${eventWord} at ${clock(setups[0].second)} elapsed${kills ? ", kill recorded" : ""}`
              : `${areas}: ${setups.length} ${eventWord}s${kills ? `, ${kills} with a kill` : ""}`;
            return <button key={`${x},${y}`} type="button"
              className={`op-marker mono ${operatorPoints ? "" : "utility-marker"} ${openings ? "marker-opening" : kills ? "marker-kill" : ""}`}
              style={{ left: `${x / width * 100}%`, top: `${y / height * 100}%` }}
              aria-label={`${label}. ${countLabel(roundCount)}${openings ? `. ${openings} opening ${openings === 1 ? "pick" : "picks"}` : ""}`}
              title={`${label} · ${[...setups].sort((a, b) => a.second - b.second).map((setup) => clock(setup.second)).join(", ")} elapsed`} aria-controls={detailsId} aria-expanded={selected === index}
              onFocus={() => setSelected(index)} onClick={() => setSelected(index)} onMouseEnter={() => setSelected(index)}>
              <span aria-hidden="true">{operatorPoints ? roundCount : setups.length > 1 ? setups.length : "•"}</span>
            </button>;
          })}
        </div>
        <span className="map-scale mono" aria-hidden="true">MAP VIEW / 01</span>
      </div>
      {groups.length > 0 && <section className="marker-details" id={detailsId} aria-label={operatorPoints ? "Operator setup details" : "Utility placement details"}>
        <span className="sr-only" role="status">{selectedGroup
          ? `${selectedSetups.length} ${eventWord} details near ${zoneName(map, selectedSetups[0].zone)} are listed below the map.`
          : ""}</span>
        {selectedGroup ? <>
          <h3>{selectedSetups.length} {eventWord}{selectedSetups.length === 1 ? "" : "s"} at this spot</h3>
          <span className="round-tag mono">{countLabel(new Set(selectedSetups.map((setup) => setup.roundId)).size)}</span>
          <ul tabIndex={0} aria-label={`${eventWord} times and round references`}>
            {selectedSetups.map((setup, index) => <li key={index}>
              <span className="mono">{clock(setup.second)} elapsed</span>
              <span>{zoneName(map, setup.zone)}</span>
              <span>{setup.kind === "operator" ? setup.kill ? `${setup.openingPick ? "Opening pick" : "Later kill"}${setup.killSecond !== undefined ? ` at ${clock(setup.killSecond)}` : ""}` : "Setup only" : `${abilities[setup.ability].agent} ${abilities[setup.ability].name}`}</span>
              <small className="round-reference mono">Round {setup.roundId}{setup.match && ` · ${setup.match.date} · Patch ${setup.match.patch}`}</small>
            </li>)}
          </ul>
        </> : <p>Hover, focus, or tap a marker for times and round details. {operatorPoints ? "Marker numbers are distinct rounds; lines show approximate aim." : "Numbered markers group nearby placements."}</p>}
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

function Tendencies({ rows, map, own, rounds, phase, side, focusedZone, selectZone, ready }: {
  rows: Tendency[]; map: ScoutMap; own: boolean; rounds: Round[]; phase: RoundPhase; side: Filters["side"];
  focusedZone?: Callout; selectZone: (zone: Callout) => void; ready: boolean;
}) {
  const [showAll, setShowAll] = useState(false);
  const sides = side === "all" ? ["attack", "defense"] as const : [side];
  return (
    <aside className="panel tendencies">
      <div className="panel-heading">
        <div className="eyebrow"><Flag size={13} /> {own ? "SELF REVIEW" : "COUNTERPLAY"}</div>
        <h2>{own ? "Predictable habits" : "Top tendencies"}</h2>
        <p>{own ? "Repetition by zone and ability; win rates are descriptive, not causal." : "Ranked by distinct-round count. Select a callout to highlight it."}</p>
      </div>
      {rows.length === 0 && <p className="empty">No repeated placements for these filters.</p>}
      <ol className="tendency-list">
        {(showAll ? rows : rows.slice(0, 3)).map((row) => {
          const ability = abilities[row.ability];
          const index = rows.findIndex((item) => item.roundCount === row.roundCount);
          const impact = own ? habitImpact(rounds, row.ability, row.zone, phase) : undefined;
          return <li key={`${row.ability}:${row.zone}`}>
            <span className="tendency-index mono">{String(index + 1).padStart(2, "0")}</span>
            <div>
              <div className="tendency-category mono">{ability.agent} / {ability.name}</div>
              <h3><button type="button" className="callout-button" disabled={!ready} aria-pressed={focusedZone === row.zone} onClick={() => selectZone(row.zone)}>{zoneName(map, row.zone)} <MapPinned size={13} /></button></h3>
              <PatternEvidence count={row.roundCount} />
              <p>{row.roundCount} / {rounds.length} selected rounds · {rate(row.roundCount, rounds.length)} {own ? "repetition rate" : "placement rate"}</p>
              {impact && <div className="habit-impact">
                <span>Cloud9 win rate with placement: <strong>{rate(impact.habits.wins, impact.habits.rounds)}</strong> ({impact.habits.wins}/{impact.habits.rounds})</span>
                <span>Without it: <strong>{rate(impact.other.wins, impact.other.rounds)}</strong> ({impact.other.wins}/{impact.other.rounds})</span>
                {Math.min(impact.habits.rounds, impact.other.rounds) < minPatternRounds && <span className="sample-caveat">Too few rounds for a strong win-rate comparison.</span>}
              </div>}
              {sides.map((c9Side) => <p key={c9Side}><strong>C9 {c9Side === "attack" ? "attack" : "defense"}:</strong> {counterplay(map, row.zone, row.ability, c9Side, own)}</p>)}
            </div>
          </li>;
        })}
      </ol>
      {rows.length > 3 && <button className="show-tendencies" type="button" disabled={!ready} onClick={() => setShowAll(!showAll)}>
        {showAll ? "Show top 3" : `Show all ${rows.length} tendencies`}
      </button>}
    </aside>
  );
}

function OperatorTiming({ summary, selectedSummary, full, map, phase, side, total, bucket, selectBucket, ready }: {
  summary: ReturnType<typeof summarizeOperator>; selectedSummary: ReturnType<typeof summarizeOperator>; full: ReturnType<typeof summarizeOperator>;
  map: ScoutMap; phase: RoundPhase; side: Filters["side"]; total: number; bucket: number | null;
  selectBucket: (bucket: number | null) => void; ready: boolean;
}) {
  const topZone = selectedSummary.zones[0];
  const leaders = topZone ? selectedSummary.zones.filter((zone) => zone.roundCount === topZone.roundCount) : [];
  const holdTimes = selectedSummary.points.filter((point) => leaders.some((leader) => leader.zone === point.zone)).map((point) => point.second).sort((a, b) => a - b);
  const quantile = (p: number) => holdTimes[Math.round((holdTimes.length - 1) * p)];
  const mobility = operatorMobility(full.points);
  const first = mobility.opening.map((point) => point.second).sort((a, b) => a - b);
  const withKill = full.points.filter((point) => point.kill).length;
  const openingPicks = full.points.filter((point) => point.openingPick);
  const openingTimes = openingPicks.flatMap((point) => point.killSecond ?? []).sort((a, b) => a - b);
  return (
    <aside className="panel tendencies">
      <div className="panel-heading">
        <div className="eyebrow"><Clock3 size={13} /> ROUND TIMING</div>
        <h2>When the Operator sets up</h2>
        <p>Elapsed after barriers drop{phase === "all" ? "." : ` · ${roundPhases[phase].name.toLowerCase()} round only.`} Bar length is the share of selected rounds (0–100%). Select a bucket to filter the map.</p>
      </div>
      <ul className="time-list">
        {summary.bins.map((bin) => <li key={bin.start}><button type="button" className="time-bin" aria-pressed={bucket === bin.start}
          disabled={!ready || !bin.setupCount} onClick={() => selectBucket(bucket === bin.start ? null : bin.start)}>
          <div className="time-line"><span className="mono">{timeRange(bin.start, bin.end)}</span><strong>{bin.setupCount ? `${bin.setupCount} ${bin.setupCount === 1 ? "setup" : "setups"}` : "No setups"}</strong></div>
          <div className="bar-track" aria-hidden="true"><div style={{ width: rate(bin.roundCount, total) }} /></div>
          {!!bin.roundCount && <span className="time-rounds mono">{countLabel(bin.roundCount)} with a setup</span>}
        </button></li>)}
      </ul>
      <div className="operator-counter operator-metrics">
        <div className="eyebrow"><Activity size={13} /> FULL-ROUND PROFILE</div>
        <p>Operator in <strong>{mobility.rounds}/{total}</strong> selected rounds ({rate(mobility.rounds, total)}).</p>
        {first.length > 0 && <p>Median first hold: <strong>{clock(first[Math.round((first.length - 1) / 2)])}</strong>. Changed callout in <strong>{mobility.repositioned}/{mobility.rounds}</strong> Operator rounds.</p>}
        {full.points.length > 0 && <p>Kill recorded on <strong>{withKill}/{full.points.length}</strong> setups, not a shot conversion rate.</p>}
        {openingPicks.length > 0 && <p><strong>{openingPicks.length}</strong> opening {openingPicks.length === 1 ? "pick" : "picks"}{openingTimes.length > 0 && <> · median <strong>{clock(openingTimes[Math.floor(openingTimes.length / 2)])}</strong> elapsed</>}.</p>}
      </div>
      {topZone && <div className="operator-counter">
        <div className="eyebrow"><Target size={13} /> {leaders.length > 1 ? "TIED HOLDS" : topZone.roundCount > 1 ? "MOST REPEATED HOLD" : "OBSERVED HOLD"}</div>
        <h3>{leaders.map(({ zone }) => zoneName(map, zone)).join(" / ")}</h3>
        <PatternEvidence count={topZone.roundCount} />
        <p>Median setup: <strong>{clock(quantile(.5))}</strong>. {holdTimes.length >= 4 ? `Middle half: ${timeRange(quantile(.25), quantile(.75))} elapsed.` : "Too few setups for a useful timing window."}</p>
        <p>{side === "attack"
          ? `On C9 defense, don't solo re-peek the angle at ${zoneName(map, topZone.zone)}. Break sight with a smoke and pair the retake swing.`
          : `Before crossing into ${zoneName(map, topZone.zone)}, block the Operator's sightline around the observed window. If the angle is still covered, take another lane rather than dry-peeking.`}</p>
      </div>}
      {selectedSummary.zones.length > 0 && <div className="operator-counter">
        <div className="eyebrow"><MapPinned size={13} /> POSITION COVERAGE</div>
        <ul className="position-coverage">
          {selectedSummary.zones.map(({ zone, roundCount }) => <li key={zone}><span>{zoneName(map, zone)}</span><span className="round-tag mono">{countLabel(roundCount)}</span></li>)}
        </ul>
      </div>}
    </aside>
  );
}

export default function Dashboard({ matchups, initialFilters }: { matchups: Record<string, ScoutData>; initialFilters: Filters }) {
  const [filters, setFilters] = useState(initialFilters);
  const [ready, setReady] = useState(false);
  const [focusedZone, setFocusedZone] = useState<Callout>();
  const [bucket, setBucket] = useState<number | null>(null);
  useEffect(() => {
    function sync() {
      const { searchParams } = new URL(window.location.href);
      setFilters(readFilters((key) => searchParams.get(key)));
      setFocusedZone(undefined);
      setBucket(null);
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
    setFocusedZone(undefined);
    setBucket(null);
  }

  const { opponent: opponentId, map: mapName, side, phase, tab: view, utility: ability } = filters;
  const opponent = opponents.find((team) => team.id === opponentId) ?? opponents[0];
  const map = maps.find((item) => item.name === mapName) ?? maps[0];
  const data = matchups[`${opponent.id}:${map.name}`];
  const rounds = data.rounds.filter((round) => side === "all" || round.side === side);
  const utility = summarizeUtility(rounds, "opponent", ability, phase);
  const own = summarizeUtility(rounds, "cloud9", ability, phase);
  const operator = summarizeOperator(rounds, phase);
  const activeBin = operator.bins.find((bin) => bin.start === bucket);
  const selectedOperator = activeBin ? summarizeOperator(rounds, phase, activeBin) : operator;
  const isOperator = view === "operator";
  const isOwn = view === "cloud9";
  const current = isOperator ? selectedOperator : isOwn ? own : utility;
  const displayedUtility = isOwn ? own.points : utility.points;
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
                <p>{isOperator ? `${trackedPlayer}${data.source === "sample" ? " · fictional sample player" : ""}${activeBin ? ` · ${timeRange(activeBin.start, activeBin.end)}` : ""}`
                  : isOwn ? `Cloud9 ${side === "all" ? "attack and defense" : oppositeSide(side)} · sentinel utility` : "Where opponents place sentinel utility."}</p>
                <p>{current.roundCount} / {rounds.length} selected rounds with at least one {isOperator ? "Operator setup" : ability === "all" ? "matching placement" : abilities[ability].name}.</p>
              </div>
              <span className="round-tag mono">{countLabel(current.roundCount)}</span>
            </div>
            {!isOperator && <div className="ability-filter" aria-label="Shared ability filter across both utility views">
              <button type="button" disabled={!ready} aria-pressed={ability === "all"} onClick={() => change("utility", "all")}>All utility</button>
              {abilityKeys.map((key) => <button key={key} type="button" disabled={!ready} aria-pressed={ability === key} onClick={() => change("utility", key)} title={abilities[key].agent}>{abilities[key].name}</button>)}
            </div>}
            <TacticalMap key={`${opponent.id}:${mapName}:${side}:${phase}:${view}:${bucket}:${ability}`} map={map}
              utilityPoints={displayedUtility} operatorPoints={isOperator ? selectedOperator.points : undefined} focusedZone={focusedZone} />
            {current.points.length === 0 && <p className="empty">No {isOperator ? "Operator setups" : "utility placements"} for these filters.</p>}
            <div className="map-footer">
              <div className="legend">
                {isOperator ? <><span><i className="legend-setup" /> Setup</span><span><i className="legend-kill" /> Later kill</span><span><i className="legend-opening" /> Opening pick</span><span>Numbers = rounds</span></> :
                  abilityKeys.filter((key) => ability === "all" || key === ability).map((key) =>
                    <span key={key}><i className="legend-setup" style={{ background: abilities[key].color }} />
                      {abilities[key].name} {displayedUtility.filter((point) => point.ability === key).length}</span>)}
              </div>
              <span>{current.points.length} {isOperator ? current.points.length === 1 ? "setup" : "setups" : current.points.length === 1 ? "placement" : "placements"}</span>
            </div>
          </section>
          {isOperator ? <OperatorTiming summary={operator} selectedSummary={selectedOperator} full={phase === "all" ? operator : summarizeOperator(rounds)}
            map={map} phase={phase} side={side} total={rounds.length} bucket={bucket} selectBucket={setBucket} ready={ready} /> :
            <Tendencies key={`${opponent.id}:${mapName}:${side}:${phase}:${view}:${ability}`}
              rows={(isOwn ? own : utility).tendencies.filter((row) => row.roundCount > 1)} map={map} own={isOwn}
              rounds={rounds} phase={phase} side={oppositeSide(side)} focusedZone={focusedZone} ready={ready}
              selectZone={(zone) => setFocusedZone(focusedZone === zone ? undefined : zone)} />}
        </div>

        <footer className="data-note"><Database size={16} /><p>{data.source === "sample" && <><strong>Sample telemetry only.</strong> Rounds, players and placements are simulated. Maps are schematic. </>}
          Rounds in view are all selected rounds; pattern counts include only distinct rounds with a matching event.</p>
          <span className="mono">C9 WON {c9Wins} / {rounds.length} SELECTED</span></footer>
      </main>
    </>
  );
}
