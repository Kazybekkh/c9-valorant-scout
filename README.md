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

- Opponent utility density by map, side, and ability, with side-aware counters and selectable hotspots.
- Opponent Operator setup locations, sample sightlines, opening picks, positioning changes, and clickable timing buckets.
- Recurring Cloud9 placements with observed repetition rates, wins with and without the placement, and setup alternatives.
- Shareable filters for opponent, map, side, tab, phase and ability. On the Cloud9 tab the side selector describes Cloud9; the URL always records the opponent side.
- A shared elapsed-time filter narrows events to early (0:00–0:19), mid (0:20–0:59), or late (1:00 onward). Operator setups past 1:40 appear in a separate bucket.

All telemetry, including names, matches, opening picks and sightlines, is seeded sample data, not match observations. Maps are original schematics, not game minimaps. Rounds in view are all rounds for the selected matchup and side; pattern counts represent distinct rounds with a matching event, even if the event happened multiple times in one round. Repetition rates use all selected rounds as the denominator and are not opportunity-adjusted. Suggestions based on fewer than five rounds are marked as small samples; this is a caution threshold, not a statistical confidence measure.

`lib/scouting.ts` defines `ScoutSource` and the sample adapter; `app/page.tsx` loads those matchups server-side. A future match-data adapter should normalize round IDs, opponent side, events and zone coordinates to the same contract using the schematic coordinates in `lib/maps.ts`.
