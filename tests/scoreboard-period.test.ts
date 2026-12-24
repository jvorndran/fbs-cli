import { expect, test } from "bun:test";
import { parse } from "yaml";

import type { CfbdApi } from "../src/cfbd/api";
import { runCli } from "../src/index";

const rows = [
  { id: 1, period: 0 },
  { id: 2, period: 3 },
  { id: 3, period: 4 },
  { id: 4, period: 5 },
  { id: 5, period: null },
  { id: 6 },
].map(row => ({
  ...row,
  status: "in_progress",
  neutralSite: false,
  conferenceGame: true,
  homeTeam: { id: 3, name: "Home" },
  awayTeam: { id: 33, name: "Away" },
  venue: { name: "Field" },
  betting: { spread: -3.123456789 },
}));

async function invoke(flags: string[]) {
  const calls: unknown[][] = [];
  const api = {
    async scoreboard(...args: unknown[]) { calls.push(args); return rows; },
  } as unknown as CfbdApi;
  let stdout = "", stderr = "";
  const exitCode = await runCli(["scoreboard", ...flags], {
    api, environment: {},
    io: { stdout: value => { stdout += value; }, stderr: value => { stderr += value; } },
  });
  return { exitCode, stdout, stderr, calls };
}

for (const [flags, expected, filters] of [
  [["--min-period=3"], [2, 3, 4], { min_period: 3 }],
  [["--max-period=3"], [1, 2], { max_period: 3 }],
  [["--min-period=3", "--max-period=4"], [2, 3], { min_period: 3, max_period: 4 }],
  [["--min-period=0", "--max-period=0"], [1], { min_period: 0, max_period: 0 }],
  [["--min-period=6"], [], { min_period: 6 }],
] as const) {
  test(`scoreboard period bounds ${flags.join(" ")} match inclusively`, async () => {
    const result = await invoke([...flags, "--conference=ACC", "--classification=fbs"]);
    expect(result.exitCode).toBe(0);
    expect(result.stderr).toBe("");
    expect(result.calls).toEqual([[{ conference: "ACC", classification: "fbs" }]]);
    const document = parse(result.stdout);
    expect(document.query).toEqual({ conference: "ACC", classification: "fbs" });
    expect(document.filters).toEqual(filters);
    expect(document.count).toBe(expected.length);
    expect(document.scoreboard.map((game: { id: number }) => game.id)).toEqual(expected);
    if (document.count) expect(document.scoreboard[0].betting.spread).toBe(-3.123456789);
  });
}

test("scoreboard period bounds intersect existing filters without altering game values", async () => {
  const flags = ["--min-period=3", "--max-period=4", "--team-id=33",
    "--id=3", "--status=in_progress", "--venue=field", "--neutral-site=false", "--conference-game=true"];
  const result = await invoke(flags);
  const document = parse(result.stdout);
  expect(result.exitCode).toBe(0);
  expect(document.count).toBe(1);
  expect(document.filters.min_period).toBe(3);
  expect(document.filters.max_period).toBe(4);
  const original = parse((await invoke(["--id=3"])).stdout).scoreboard[0];
  expect(document.scoreboard).toEqual([original]);
  expect(parse((await invoke(["--min-period=5", "--id=3"])).stdout).count).toBe(0);
});

test("unfiltered scoreboard retains games with missing periods and provider order", async () => {
  const result = await invoke([]);
  expect(result.exitCode).toBe(0);
  const document = parse(result.stdout);
  expect(document.filters).toBeUndefined();
  expect(document.count).toBe(6);
  expect(document.scoreboard.map((game: { id: number }) => game.id)).toEqual([1, 2, 3, 4, 5, 6]);
  expect(document.scoreboard.map((game: { period?: number }) => game.period)).toEqual([0, 3, 4, 5, undefined, undefined]);
});

for (const flag of ["min-period", "max-period"]) {
  for (const value of ["-1", "1.5", "NaN", "Infinity", "9007199254740992", "", "3x"]) {
    test(`invalid scoreboard ${flag} ${JSON.stringify(value)} fails before fetching`, async () => {
      const result = await invoke([`--${flag}=${value}`]);
      expect(result.exitCode).toBe(2);
      expect(result.stdout).toBe("");
      expect(result.calls).toEqual([]);
      expect(parse(result.stderr).error).toBeDefined();
    });
  }
}

test("reversed scoreboard period bounds fail before fetching", async () => {
  const result = await invoke(["--min-period=5", "--max-period=4"]);
  expect(result.exitCode).toBe(2);
  expect(result.stdout).toBe("");
  expect(result.calls).toEqual([]);
  expect(parse(result.stderr).error.message).toContain("min-period must not exceed max-period");
});

test("scoreboard period help is available offline", async () => {
  const result = await invoke(["--help"]);
  expect(result.exitCode).toBe(0);
  expect(result.calls).toEqual([]);
  expect(result.stdout).toContain("--min-period");
  expect(result.stdout).toContain("--max-period");
});
