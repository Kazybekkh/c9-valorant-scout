import { maps } from "./maps.ts";
import { abilities, opponents, roundPhases, type Ability, type RoundPhase, type Side } from "./scouting.ts";

export type Filters = {
  opponent: string;
  map: string;
  side: Side | "all";
  tab: "utility" | "operator" | "cloud9";
  phase: RoundPhase;
  utility: Ability | "all";
};

const defaults: Filters = {
  opponent: opponents[0].id, map: maps[0].name, side: "all", tab: "utility", phase: "all", utility: "all",
};
const keys = Object.keys(defaults) as (keyof Filters)[];

export function readFilters(get: (key: string) => string | null): Filters {
  const opponent = opponents.find(({ id }) => id === get("opponent"))?.id ?? defaults.opponent;
  const map = maps.find(({ name }) => name.toLowerCase() === get("map")?.toLowerCase())?.name ?? defaults.map;
  const side = get("side");
  const tab = get("tab");
  const phase = get("phase");
  const utility = get("utility");
  return {
    opponent, map,
    side: side === "attack" || side === "defense" ? side : "all",
    tab: tab === "operator" || tab === "cloud9" ? tab : "utility",
    phase: phase && Object.hasOwn(roundPhases, phase) ? phase as RoundPhase : "all",
    utility: utility && Object.hasOwn(abilities, utility) ? utility as Ability : "all",
  };
}

export function updateFilterUrl(url: URL, filters: Filters) {
  for (const key of keys) {
    if (filters[key] === defaults[key]) url.searchParams.delete(key);
    else url.searchParams.set(key, filters[key]);
  }
  return url.pathname + url.search + url.hash;
}

export function oppositeSide(side: Filters["side"]): Filters["side"] {
  return side === "attack" ? "defense" : side === "defense" ? "attack" : "all";
}
