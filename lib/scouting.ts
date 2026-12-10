import { maps, type ScoutMap } from "./maps.ts";

export const opponents = [
  { id: "sen", name: "Sentinels", short: "SEN", sniper: "Avery “Kite” Chen" },
  { id: "100t", name: "100 Thieves", short: "100T", sniper: "Mika “Relay” Park" },
  { id: "g2", name: "G2 Esports", short: "G2", sniper: "Jules “Echo” Martin" },
] as const;

export const abilities = {
  trapwire: { agent: "Cypher", name: "Trapwire", color: "#ffb078" },
  spycam: { agent: "Cypher", name: "Spycam", color: "#c4a6ff" },
  turret: { agent: "Killjoy", name: "Turret", color: "#5ad0fc" },
  alarmbot: { agent: "Killjoy", name: "Alarmbot", color: "#7ce6a7" },
  nanoswarm: { agent: "Killjoy", name: "Nanoswarm", color: "#ff839f" },
} as const;

export type Ability = keyof typeof abilities;
export type Side = "attack" | "defense";
export const roundPhases = {
  all: { name: "Full round", start: 0, end: null },
  early: { name: "Early", start: 0, end: 19 },
  mid: { name: "Mid", start: 20, end: 59 },
  late: { name: "Late", start: 60, end: null },
} as const;
export type RoundPhase = keyof typeof roundPhases;
type Team = "opponent" | "cloud9";
type ZoneKey = keyof ScoutMap["zones"];
type Location = { zone: ZoneKey; x: number; y: number };
type Event = Location & { team: Team; second: number } & (
  { kind: "utility"; ability: Ability } | { kind: "operator"; player: string; kill: boolean; openingPick?: boolean; killSecond?: number; sightline?: { x: number; y: number } }
);
type Match = { date: string; patch: string };
export type Round = { id: string; side: Side; winner: Team; match?: Match; events: Event[] };
export type ScoutData = {
  source: "sample" | "match";
  rounds: Round[];
};
export type ScoutSource = (opponentId: string, mapName: string) => ScoutData;

const utilityGroups = [
  { ability: "trapwire", zone: "aEntry", rate: 0.73 },
  { ability: "spycam", zone: "aSite", rate: 0.48 },
  { ability: "turret", zone: "bSite", rate: 0.50 },
  { ability: "alarmbot", zone: "bEntry", rate: 0.39 },
  { ability: "nanoswarm", zone: "bSite", rate: 0.35 },
] as const;

function randomFor(seed: string) {
  let state = Array.from(seed).reduce((hash, char) => (Math.imul(31, hash) + char.charCodeAt(0)) >>> 0, 1);
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const sampleSource: ScoutSource = (opponentId, mapName) => {
  const opponent = opponents.find((item) => item.id === opponentId);
  const map = maps.find((item) => item.name === mapName);
  if (!opponent || !map) return { source: "sample", rounds: [] };
  const random = randomFor(opponentId + mapName);
  const location = (zone: ZoneKey, spread: number): Location => {
    const center = map.zones[zone] ?? map.zones.mid;
    return { zone, x: Math.round(center.x + (random() - 0.5) * spread), y: Math.round(center.y + (random() - 0.5) * spread) };
  };
  const order = opponents.indexOf(opponent);
  const rounds = Array.from({ length: 48 }, (_, i): Round => {
    const side = i % 24 < 12 ? "defense" : "attack";
    const events: Event[] = [];
    for (const team of ["opponent", "cloud9"] as const) {
      const defending = team === "opponent" ? side === "defense" : side === "attack";
      for (const group of utilityGroups) {
        const preferred = team === "cloud9" ? group.ability === "trapwire" ? "bEntry" : group.zone :
          order === 1 && group.zone === "aEntry" ? "mid" : order === 2 && group.zone === "bSite" ? map.zones.cSite ? "cSite" : "aSite" : group.zone;
        if (random() < group.rate * (defending ? 1 : 0.56)) {
          const zone = random() < 0.87 ? preferred : "mid";
          const late = random() < (defending ? 0.09 : 0.23);
          const second = late ? 60 + Math.floor(random() * 39) :
            Math.floor(random() * (defending ? 22 : 36)) + (defending ? 0 : 24);
          events.push({ ...location(zone, 41), kind: "utility", ability: group.ability, team, second });
        }
      }
    }
    if (i % 12 >= 2 && random() < 0.84) {
      const primary = side === "defense" ? (["aHold", "midHold", "bHold"] as const)[order] :
        (["aEntry", "mid", "bEntry"] as const)[order];
      const position = location(primary, 41);
      const second = 3 + Math.floor(random() * (side === "defense" ? 21 : 60));
      const kill = random() < 0.47;
      const aim = (from: Location, toward: ZoneKey) => {
        const target = map.zones[toward] ?? map.zones.mid;
        const length = Math.hypot(target.x - from.x, target.y - from.y) || 1;
        return { x: from.x + (target.x - from.x) * 35 / length, y: from.y + (target.y - from.y) * 35 / length };
      };
      events.push({ ...position, kind: "operator", team: "opponent", player: opponent.sniper, second, kill,
        openingPick: kill && second < 22 && i % 3 !== 0, killSecond: kill ? second + 2 + i % 8 : undefined,
        sightline: aim(position, primary === "aHold" ? "aEntry" : primary === "bHold" ? "bEntry" : side === "attack" ? "aSite" : "mid") });
      if (random() < 0.65) {
        const moved = location(random() < 0.5 ? "midHold" : "bHold", 34);
        const second = 35 + Math.floor(random() * 53);
        const kill = random() < 0.39;
        events.push({ ...moved, kind: "operator", team: "opponent",
          player: opponent.sniper, second, kill, killSecond: kill ? second + 2 + i % 8 : undefined,
          sightline: aim(moved, moved.zone === "bHold" ? "bEntry" : "mid") });
      }
    }
    return { id: `${opponentId}-${mapName}-${1 + Math.floor(i / 24)}-${1 + i % 24}`,
      match: i < 24 ? { date: "2025-02-08", patch: "10.02" } : { date: "2025-02-15", patch: "10.02" },
      side, winner: random() < 0.51 ? "cloud9" : "opponent", events };
  });
  const buyOrder = randomFor(`operator-economy:${opponentId}:${mapName}`);
  const operatorRounds = new Set(rounds.filter((round) => round.events.some((event) => event.kind === "operator"))
    .map((round) => ({ id: round.id, roll: buyOrder() })).sort((a, b) => a.roll - b.roll)
    .slice(0, 14 + order).map(({ id }) => id));
  return { source: "sample", rounds: rounds.map((round) => operatorRounds.has(round.id) ? round :
    { ...round, events: round.events.filter((event) => event.kind !== "operator") }) };
};

export const getScoutData: ScoutSource = sampleSource;

function inPhase(second: number, phase: RoundPhase) {
  const { start, end } = roundPhases[phase];
  return Number.isFinite(second) && second >= start && (end === null || second <= end);
}

export function summarizeUtility(rounds: Round[], team: Team, ability: Ability | "all" = "all", phase: RoundPhase = "all") {
  const points: (Event & { kind: "utility"; roundId: string; match?: Match })[] = [];
  const matchingRounds = new Set<string>();
  const groups = new Map<string, { ability: Ability; zone: ZoneKey; roundIds: Set<string> }>();
  for (const round of rounds) {
    for (const event of round.events) {
      if (event.kind !== "utility" || event.team !== team || (ability !== "all" && ability !== event.ability) || !inPhase(event.second, phase)) continue;
      matchingRounds.add(round.id);
      points.push({ ...event, roundId: round.id, match: round.match });
      const key = `${event.ability}:${event.zone}`;
      const group = groups.get(key) ?? { ability: event.ability, zone: event.zone, roundIds: new Set<string>() };
      group.roundIds.add(round.id);
      groups.set(key, group);
    }
  }
  const tendencies = [...groups.values()].map(({ ability, zone, roundIds }) =>
    ({ ability, zone, roundCount: roundIds.size })).sort((a, b) => b.roundCount - a.roundCount);
  return { points, roundCount: matchingRounds.size, tendencies };
}

export function summarizeOperator(rounds: Round[], phase: RoundPhase = "all", window?: { start: number; end: number | null }) {
  const points: (Event & { kind: "operator"; roundId: string; match?: Match })[] = [];
  const matchingRounds = new Set<string>();
  const bins = Array.from({ length: 5 }, (_, i) =>
    ({ start: i * 20, end: i === 4 ? 100 : i * 20 + 19, setupCount: 0, roundIds: new Set<string>() }));
  const overflow = { start: 101, end: null, setupCount: 0, roundIds: new Set<string>() };
  const zones = new Map<ZoneKey, Set<string>>();
  for (const round of rounds) {
    for (const event of round.events) {
      if (event.kind !== "operator" || event.team !== "opponent" || event.second < 0 || !Number.isFinite(event.second)) continue;
      const second = Math.floor(event.second);
      if (!inPhase(second, phase) || (window && (second < window.start || (window.end !== null && second > window.end)))) continue;
      points.push({ ...event, second, roundId: round.id, match: round.match });
      matchingRounds.add(round.id);
      const bin = second > 100 ? overflow : bins[Math.min(bins.length - 1, Math.floor(second / 20))];
      bin.setupCount++;
      bin.roundIds.add(round.id);
      const zoneRounds = zones.get(event.zone) ?? new Set<string>();
      zoneRounds.add(round.id);
      zones.set(event.zone, zoneRounds);
    }
  }
  return {
    points, roundCount: matchingRounds.size,
    bins: (overflow.setupCount ? [...bins, overflow] : bins).filter(({ start }) => inPhase(start, phase))
      .map(({ start, end, setupCount, roundIds }) => ({ start, end, setupCount, roundCount: roundIds.size })),
    zones: [...zones].map(([zone, roundIds]) => ({ zone, roundCount: roundIds.size })).sort((a, b) => b.roundCount - a.roundCount),
  };
}

export function habitImpact(rounds: Round[], ability: Ability, zone: ZoneKey, phase: RoundPhase) {
  const habits = { rounds: 0, wins: 0 };
  const other = { rounds: 0, wins: 0 };
  for (const round of rounds) {
    const repeated = round.events.some((event) => event.kind === "utility" && event.team === "cloud9" &&
      event.ability === ability && event.zone === zone && inPhase(event.second, phase));
    const sample = repeated ? habits : other;
    sample.rounds++;
    if (round.winner === "cloud9") sample.wins++;
  }
  return { habits, other };
}

export function operatorMobility(points: ReturnType<typeof summarizeOperator>["points"]) {
  const byRound = new Map<string, typeof points>();
  for (const point of points) {
    const setups = byRound.get(point.roundId) ?? [];
    setups.push(point);
    byRound.set(point.roundId, setups);
  }
  const opening = [...byRound.values()].map((setups) => setups.reduce((first, next) => first.second <= next.second ? first : next));
  const repositioned = [...byRound.values()].filter((setups) => new Set(setups.map(({ zone }) => zone)).size > 1).length;
  return { opening, repositioned, rounds: byRound.size };
}

export function leadingOperatorHolds({ zones, points }: ReturnType<typeof summarizeOperator>) {
  const topCount = zones[0]?.roundCount;
  return zones.filter(({ roundCount }) => roundCount === topCount).map((hold) => ({
    ...hold,
    times: points.filter(({ zone }) => zone === hold.zone).map(({ second }) => second).sort((a, b) => a - b),
  }));
}

export function median(sortedTimes: number[]) {
  const middle = Math.floor(sortedTimes.length / 2);
  return sortedTimes.length % 2 ? sortedTimes[middle] : (sortedTimes[middle - 1] + sortedTimes[middle]) / 2;
}
