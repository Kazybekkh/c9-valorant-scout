import { maps, type ScoutMap } from "./maps.ts";

export const opponents = [
  { id: "sen", name: "Sentinels", short: "SEN", sniper: "SEN Operator player" },
  { id: "100t", name: "100 Thieves", short: "100T", sniper: "100T Operator player" },
  { id: "g2", name: "G2 Esports", short: "G2", sniper: "G2 Operator player" },
] as const;

export const abilities = {
  trapwire: { agent: "Cypher", name: "Trapwire", counter: "Send a Sova Shock Bolt or Raze Paint Shells through the choke before the entry player crosses." },
  spycam: { agent: "Cypher", name: "Spycam", counter: "Clear the camera from cover before showing the spike or committing the rest of the team." },
  turret: { agent: "Killjoy", name: "Turret", counter: "Smoke its sightline or clear it with a swing before the entry group follows." },
  alarmbot: { agent: "Killjoy", name: "Alarmbot", counter: "Clear the bot with damage utility before walking into the choke; avoid swinging while vulnerable." },
  nanoswarm: { agent: "Killjoy", name: "Nanoswarm", counter: "Sweep the plant zone for grenades; if they activate, pause the plant or change the plant spot." },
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
  { kind: "utility"; ability: Ability } | { kind: "operator"; player: string; kill: boolean }
);
export type Round = { id: string; side: Side; winner: Team; events: Event[] };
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
  const location = (zone: ZoneKey, spread: number): Location => ({
    zone,
    x: Math.round(map.zones[zone].x + (random() - 0.5) * spread),
    y: Math.round(map.zones[zone].y + (random() - 0.5) * spread),
  });
  const order = opponents.indexOf(opponent);
  const rounds = Array.from({ length: 48 }, (_, i): Round => {
    const side = i % 24 < 12 ? "defense" : "attack";
    const events: Event[] = [];
    for (const team of ["opponent", "cloud9"] as const) {
      const defending = team === "opponent" ? side === "defense" : side === "attack";
      for (const group of utilityGroups) {
        const preferred = team === "cloud9" ? group.ability === "trapwire" ? "bEntry" : group.zone :
          order === 1 && group.zone === "aEntry" ? "mid" : order === 2 && group.zone === "bSite" ? "aSite" : group.zone;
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
      events.push({ ...location(primary, 41), kind: "operator", team: "opponent", player: opponent.sniper,
        second: 3 + Math.floor(random() * (side === "defense" ? 21 : 60)), kill: random() < 0.47 });
      if (random() < 0.65) {
        events.push({ ...location(random() < 0.5 ? "midHold" : "bHold", 34), kind: "operator", team: "opponent",
          player: opponent.sniper, second: 35 + Math.floor(random() * 53), kill: random() < 0.39 });
      }
    }
    return { id: `${opponentId}-${mapName}-${1 + Math.floor(i / 24)}-${1 + i % 24}`,
      side, winner: random() < 0.51 ? "cloud9" : "opponent", events };
  });
  return { source: "sample", rounds };
};

export const getScoutData: ScoutSource = sampleSource;

function inPhase(second: number, phase: RoundPhase) {
  const { start, end } = roundPhases[phase];
  return Number.isFinite(second) && second >= start && (end === null || second <= end);
}

export function summarizeUtility(rounds: Round[], team: Team, ability: Ability | "all" = "all", phase: RoundPhase = "all") {
  const points: (Event & { kind: "utility" })[] = [];
  const matchingRounds = new Set<string>();
  const groups = new Map<string, { ability: Ability; zone: ZoneKey; roundIds: Set<string> }>();
  for (const round of rounds) {
    for (const event of round.events) {
      if (event.kind !== "utility" || event.team !== team || (ability !== "all" && ability !== event.ability) || !inPhase(event.second, phase)) continue;
      matchingRounds.add(round.id);
      points.push(event);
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

export function summarizeOperator(rounds: Round[], phase: RoundPhase = "all") {
  const points: (Event & { kind: "operator"; roundId: string })[] = [];
  const matchingRounds = new Set<string>();
  const bins = Array.from({ length: 5 }, (_, i) =>
    ({ start: i * 20, end: i === 4 ? 100 : i * 20 + 19, setupCount: 0, roundIds: new Set<string>() }));
  const overflow = { start: 101, end: null, setupCount: 0, roundIds: new Set<string>() };
  const zones = new Map<ZoneKey, Set<string>>();
  for (const round of rounds) {
    for (const event of round.events) {
      if (event.kind !== "operator" || event.team !== "opponent" || event.second < 0 || !Number.isFinite(event.second)) continue;
      const second = Math.floor(event.second);
      if (!inPhase(second, phase)) continue;
      points.push({ ...event, second, roundId: round.id });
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
