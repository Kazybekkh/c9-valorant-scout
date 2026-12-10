import assert from "node:assert/strict";
import { test } from "node:test";
import { counterplay } from "./coaching.ts";
import { oppositeSide, readFilters, updateFilterUrl } from "./filters.ts";
import { groupMapLocations, maps } from "./maps.ts";
import { getScoutData, habitImpact, leadingOperatorHolds, median, operatorMobility, opponents, summarizeOperator, summarizeUtility, type Round } from "./scouting.ts";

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
      const operator = summarizeOperator(data.rounds);
      assert.ok(operator.roundCount / data.rounds.length >= 0.25 && operator.roundCount / data.rounds.length <= 0.4);
      assert.ok(operator.points.every((point) => point.sightline && point.match?.patch && (!point.openingPick || point.kill)));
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

test("tied Operator holds keep their own setup times", () => {
  const profile = summarizeOperator([
    { ...rounds[0], events: [{ ...setup, second: 10 }, { ...setup, second: 72, zone: "midHold" }, { ...setup, zone: "bSite" }] },
    { ...rounds[1], events: [{ ...setup, second: 8 }, { ...setup, second: 69, zone: "midHold" }] },
  ]);
  assert.deepEqual(leadingOperatorHolds(profile), [
    { zone: "aEntry", roundCount: 2, times: [8, 10] },
    { zone: "midHold", roundCount: 2, times: [69, 72] },
  ]);
});

test("timing median averages both middle values for even samples", () => {
  assert.equal(median([8, 10]), 9);
  assert.equal(median([5, 10, 11, 22]), 10.5);
  assert.equal(median([5, 10, 22]), 10);
});

test("overlapping Operator setups share a marker without losing times, kills, or round IDs", () => {
  const profile = summarizeOperator([
    { ...rounds[0], events: [{ ...setup, second: 13 }, { ...setup, second: 53, kill: true }] },
    { ...rounds[1], events: [{ ...setup, x: setup.x + 2, y: setup.y - 3 }, { ...setup, x: setup.x + 45 }] },
  ]);
  const groups = groupMapLocations(profile.points);
  assert.equal(groups.length, 2);
  assert.deepEqual(groups[0].setups.map(({ second, kill, roundId }) => [second, kill, roundId]),
    [[13, false, "first"], [53, true, "first"], [19, false, "second"]]);
  assert.deepEqual(groups[1].setups, [profile.points[3]]);
});

test("Operator timing excludes invalid seconds and puts extended-round setups in their own bin", () => {
  const summary = summarizeOperator([{ ...rounds[0], events: [-1, NaN, Infinity, 100, 101, 125].map((second) => ({ ...setup, second })) }], "late");
  assert.deepEqual(summary.points.map(({ second }) => second), [100, 101, 125]);
  assert.deepEqual(summary.bins.slice(-2).map(({ start, end, setupCount }) => [start, end, setupCount]),
    [[80, 100, 1], [101, null, 2]]);
});

test("filter links round trip all selections, preserve unrelated parameters, and validate unknown values", () => {
  const url = new URL("https://example.test/?opponent=g2&map=haven&side=defense&tab=cloud9&phase=late&utility=trapwire&utm=demo#scout");
  const filters = readFilters((key) => url.searchParams.get(key));
  assert.deepEqual(filters, { opponent: "g2", map: "Haven", side: "defense", tab: "cloud9", phase: "late", utility: "trapwire" });
  assert.equal(oppositeSide(filters.side), "attack");
  const href = updateFilterUrl(url, filters);
  assert.ok(href.includes("utm=demo") && href.endsWith("#scout"));
  assert.deepEqual(readFilters((key) => url.searchParams.get(key)), filters);
  assert.deepEqual(readFilters(() => "__proto__"), readFilters(() => null));
});

test("Cloud9 habit impact separates wins when a placement was present or absent", () => {
  assert.deepEqual(habitImpact(rounds, "trapwire", "aEntry", "early"), {
    habits: { rounds: 1, wins: 1 }, other: { rounds: 1, wins: 0 },
  });
  assert.deepEqual(habitImpact(rounds, "trapwire", "aEntry", "late"), {
    habits: { rounds: 0, wins: 0 }, other: { rounds: 2, wins: 1 },
  });
});

test("coaching distinguishes attack, defense, and lane denial", () => {
  const haven = maps.find((map) => map.name === "Haven")!;
  assert.match(counterplay(haven, "cSite", "nanoswarm", "defense", false), /C Long.*defuse/);
  assert.match(counterplay(haven, "cSite", "nanoswarm", "attack", false), /plant path at C Site/);
  assert.match(counterplay(haven, "bEntry", "nanoswarm", "attack", false), /Garage.*lane denial/);
  assert.notEqual(counterplay(haven, "bEntry", "trapwire", "attack", true), counterplay(haven, "bEntry", "turret", "defense", true));
});

test("Operator movement tracks distinct callouts per round and timing buckets filter points", () => {
  const sample: Round[] = [{ ...rounds[0], events: [setup, { ...setup, zone: "bHold", second: 41 }] }];
  const mobility = operatorMobility(summarizeOperator(sample).points);
  assert.equal(mobility.opening[0].second, 19);
  assert.equal(mobility.repositioned, 1);
  assert.equal(summarizeOperator(sample, "all", { start: 40, end: 59 }).points[0].second, 41);
});
