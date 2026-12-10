import assert from "node:assert/strict";
import { test } from "node:test";
import { groupOperatorLocations, maps } from "./maps.ts";
import { getScoutData, opponents, summarizeOperator, summarizeUtility, type Round } from "./scouting.ts";

test("every opponent/map combination has repeatable sample data for both sides", () => {
  for (const opponent of opponents) {
    for (const map of maps) {
      const data = getScoutData(opponent.id, map.name);
      assert.equal(data.source, "sample");
      assert.deepEqual(data, getScoutData(opponent.id, map.name));
      assert.equal(new Set(data.rounds.map((round) => round.id)).size, 48);
      assert.equal(data.rounds.filter((round) => round.side === "defense").length, 24);
      assert.ok(summarizeUtility(data.rounds, "opponent").roundCount > 0);
      assert.ok(summarizeUtility(data.rounds, "cloud9").roundCount > 0);
      assert.ok(summarizeOperator(data.rounds).roundCount > 0);
    }
  }
});

const baseline = { zone: "aEntry", x: 100, y: 110, second: 19, team: "opponent" } as const;
const wire = { ...baseline, kind: "utility", ability: "trapwire" } as const;
const setup = { ...baseline, kind: "operator", player: "Sniper", kill: false } as const;
const rounds: Round[] = [
  { id: "first", side: "defense", winner: "cloud9", events: [
    wire, { ...wire, second: 21 }, { ...wire, ability: "spycam", zone: "bSite" },
    { ...wire, team: "cloud9" }, setup, { ...setup, second: 18 }, { ...setup, second: 20 },
  ] },
  { id: "second", side: "attack", winner: "opponent", events: [
    wire, { ...setup, second: 100, zone: "midHold", kill: true }, { ...setup, team: "cloud9" },
  ] },
];

test("utility filters separate teams and count distinct rounds, not placements", () => {
  const opponent = summarizeUtility(rounds, "opponent", "trapwire");
  assert.equal(opponent.points.length, 3);
  assert.equal(opponent.roundCount, 2);
  assert.deepEqual(opponent.tendencies, [{ ability: "trapwire", zone: "aEntry", roundCount: 2 }]);
  assert.equal(summarizeUtility(rounds, "cloud9", "trapwire").roundCount, 1);
  assert.equal(summarizeUtility(rounds, "opponent", "alarmbot").roundCount, 0);
});

test("Operator timing counts setups and distinct rounds per bin and area separately", () => {
  const profile = summarizeOperator(rounds);
  assert.equal(profile.roundCount, 2);
  assert.equal(profile.points.length, 4);
  assert.deepEqual(profile.bins.map(({ setupCount, roundCount }) => [setupCount, roundCount]),
    [[2, 1], [1, 1], [0, 0], [0, 0], [1, 1]]);
  assert.deepEqual(profile.zones, [{ zone: "aEntry", roundCount: 1 }, { zone: "midHold", roundCount: 1 }]);
});

test("round phase filters both teams' placements and the Operator timing bins", () => {
  const phaseRounds: Round[] = [{ ...rounds[0], events: [
    wire, { ...wire, second: 20 }, { ...wire, second: 59 }, { ...wire, second: 60 },
    { ...wire, team: "cloud9", second: 60 },
    setup, { ...setup, second: 20 }, { ...setup, second: 59 }, { ...setup, second: 60 }, { ...setup, second: 100 },
  ] }];
  assert.deepEqual(summarizeUtility(phaseRounds, "opponent", "trapwire", "early").points.map((p) => p.second), [19]);
  assert.deepEqual(summarizeUtility(phaseRounds, "opponent", "trapwire", "mid").points.map((p) => p.second), [20, 59]);
  assert.equal(summarizeUtility(phaseRounds, "cloud9", "all", "early").roundCount, 0);
  assert.equal(summarizeUtility(phaseRounds, "cloud9", "all", "late").roundCount, 1);
  const late = summarizeOperator(phaseRounds, "late");
  assert.deepEqual(late.points.map((p) => p.second), [60, 100]);
  assert.deepEqual(late.bins.map(({ start, end, roundCount }) => [start, end, roundCount]), [[60, 79, 1], [80, 100, 1]]);
  assert.equal(late.roundCount, 1);
});

test("overlapping Operator setups share a marker without losing times, kills, or round IDs", () => {
  const profile = summarizeOperator([
    { ...rounds[0], events: [{ ...setup, second: 13 }, { ...setup, second: 53, kill: true }] },
    { ...rounds[1], events: [{ ...setup, x: setup.x + 2, y: setup.y - 3 }, { ...setup, x: setup.x + 45 }] },
  ]);
  const groups = groupOperatorLocations(profile.points);
  assert.equal(groups.length, 2);
  assert.deepEqual(groups[0].setups.map(({ second, kill, roundId }) => [second, kill, roundId]),
    [[13, false, "first"], [53, true, "first"], [19, false, "second"]]);
  assert.deepEqual(groups[1].setups, [profile.points[3]]);
});
