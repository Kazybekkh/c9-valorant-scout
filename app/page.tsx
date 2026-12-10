import Dashboard from "./dashboard";
import { maps } from "../lib/maps";
import { getScoutData, opponents } from "../lib/scouting";

export default function Page() {
  const matchups = Object.fromEntries(opponents.flatMap((opponent) =>
    maps.map((map) => [`${opponent.id}:${map.name}`, getScoutData(opponent.id, map.name)])));
  return <Dashboard matchups={matchups} />;
}
