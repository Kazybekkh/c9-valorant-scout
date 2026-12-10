import Dashboard from "./dashboard";
import { readFilters } from "../lib/filters";
import { maps } from "../lib/maps";
import { getScoutData, opponents } from "../lib/scouting";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const initialFilters = readFilters((key) => {
    const value = query[key];
    return Array.isArray(value) ? value[0] ?? null : value ?? null;
  });
  const matchups = Object.fromEntries(opponents.flatMap((opponent) =>
    maps.map((map) => [`${opponent.id}:${map.name}`, getScoutData(opponent.id, map.name)])));
  return <Dashboard matchups={matchups} initialFilters={initialFilters} />;
}
