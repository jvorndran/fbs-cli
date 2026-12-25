import { expect, test } from "bun:test";
import { parse } from "yaml";

import type { CfbdApi } from "../src/cfbd/api";
import { runCli } from "../src/index";

const rows = [[0, 0], [14, 7], [21, 28], [null, 7], [7, null]].map(([home, away], i) => ({
  id: i + 1, period: 3, startDate: "2026-12-25T12:00:00Z", status: "in_progress",
  neutralSite: false, conferenceGame: true, venue: {name: "Field"},
  homeTeam: {id: 3, name: "Home", points: home}, awayTeam: {id: 33, name: "Away", points: away},
  betting: {spread: -3.123456789},
}));

async function invoke(flags: string[]) {
  const calls: unknown[][] = [];
  const api = {async scoreboard(...args: unknown[]) { calls.push(args); return rows; }} as unknown as CfbdApi;
  let stdout = "", stderr = "";
  const exitCode = await runCli(["scoreboard", ...flags], {api, environment: {},
    io: {stdout: v => { stdout += v; }, stderr: v => { stderr += v; }}});
  return {exitCode, stdout, stderr, calls};
}

for (const [flags, ids, filters] of [
  [["--min-home-points=14"], [2,3], {min_home_points: 14}],
  [["--max-home-points=0"], [1], {max_home_points: 0}],
  [["--min-away-points=7", "--max-away-points=7"], [2,4], {min_away_points: 7,max_away_points: 7}],
  [["--min-home-points=7", "--max-home-points=14", "--min-away-points=0", "--max-away-points=7"], [2],
    {min_home_points: 7,max_home_points: 14,min_away_points: 0,max_away_points: 7}],
] as const) {
  test(`reported points bounds ${flags.join(" ")} filter locally`, async () => {
    const r = await invoke([...flags, "--conference=ACC", "--classification=fbs"]);
    expect(r.exitCode).toBe(0); expect(r.stderr).toBe("");
    expect(r.calls).toEqual([[{conference: "ACC", classification: "fbs"}]]);
    const d = parse(r.stdout);
    expect(d.filters).toEqual(filters); expect(d.count).toBe(ids.length);
    expect(d.scoreboard.map((g: {id: number}) => g.id)).toEqual(ids);
    expect(d.scoreboard[0].betting.spread).toBe(-3.123456789);
  });
}

test("points bounds compose with period/date/context/ID filters and preserve provider values", async () => {
  const flags = ["--min-home-points=14", "--max-away-points=7", "--min-period=3", "--from-date=2026-12-25",
    "--team-id=3", "--id=2", "--neutral-site=false", "--status=in_progress", "--venue=Field"];
  const r = await invoke(flags);
  expect(r.exitCode).toBe(0); expect(r.calls).toHaveLength(1);
  expect(parse(r.stdout).scoreboard).toEqual(parse((await invoke(["--id=2"])).stdout).scoreboard);
  const all = parse((await invoke([])).stdout);
  expect(all.filters).toBeUndefined(); expect(all.count).toBe(5);
  expect(all.scoreboard[3].home.points).toBeUndefined();
  expect(all.scoreboard[4].away.points).toBeUndefined();
});

for (const side of ["home", "away"]) {
  for (const bound of ["min", "max"]) {
    for (const value of ["-1", "1.5", "NaN", "9007199254740992"]) {
      test(`invalid ${bound}-${side}-points ${value} fails before fetch`, async () => {
        const r = await invoke([`--${bound}-${side}-points=${value}`]);
        expect(r.exitCode).not.toBe(0); expect(r.stdout).toBe(""); expect(r.calls).toEqual([]);
        expect(parse(r.stderr).error.code).toBe("cli_parse_error");
      });
    }
  }
  test(`reversed ${side} point range fails before fetch`, async () => {
    const r = await invoke([`--min-${side}-points=8`, `--max-${side}-points=7`]);
    expect(r.exitCode).not.toBe(0); expect(r.stdout).toBe(""); expect(r.calls).toEqual([]);
    expect(parse(r.stderr).error.message).toContain(`min-${side}-points must not exceed max-${side}-points`);
  });
}

test("points help is offline", async () => {
  const r = await invoke(["--help"]);
  expect(r.exitCode).toBe(0); expect(r.calls).toEqual([]);
  for (const side of ["home", "away"]) for (const bound of ["min", "max"]) {
    expect(r.stdout).toContain(`--${bound}-${side}-points`);
  }
});
