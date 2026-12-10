# C9 Scout Desk

VALORANT scouting dashboard for Cloud9.

## Run it

With Node.js 22.18+:

```sh
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Run `npm test` for the scouting analytics tests or `npm run build && npm start` to serve the production build. Vercel can build the repository using its Next.js preset without environment variables.

## What the dashboard shows

- Opponent utility density by map, side, and ability, with counters for the most repeated placements.
- Opponent Operator setup locations and timing after barriers drop, with setups tied to kills distinguished from other setups.
- Recurring Cloud9 placements an opponent might anticipate in the selected matchup.

All telemetry is seeded sample data, not match observations. Maps are original schematics, not game minimaps. Pattern counts represent distinct rounds with a matching event, even if the event happened multiple times in a round. The side filter always refers to the opponent.

`lib/scouting.ts` defines `ScoutSource` and the sample adapter; `app/page.tsx` loads those matchups server-side. A future match-data adapter should normalize round IDs, opponent side, events and zone coordinates to the same contract using the schematic coordinates in `lib/maps.ts`.
