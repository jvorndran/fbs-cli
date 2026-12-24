import { expect, test } from "bun:test";
import { parse } from "yaml";
import type { CfbdApi } from "../src/cfbd/api";
import { runCli } from "../src/index";

const dates = ["2026-08-20T00:00:00Z", "2026-08-27T23:00:00-04:00",
  "2026-09-03T00:00:00Z", "unknown", undefined];
const rows = dates.map((startDate, id) => ({id, startDate, period: id,
  homeTeam: {id: 0, name: "Home"}, awayTeam: {id: 3, name: "Away"},
  neutralSite: false, conferenceGame: true, status: "scheduled",
  betting: {spread: -3.123456789}}));

async function invoke(flags: string[]) {
  const calls: unknown[][] = [];
  const api = {async scoreboard(...args: unknown[]) { calls.push(args); return rows; }} as unknown as CfbdApi;
  let stdout = "", stderr = "";
  const exitCode = await runCli(["scoreboard", ...flags], {api, environment: {},
    io: {stdout: v => { stdout += v; }, stderr: v => { stderr += v; }}});
  return {exitCode, stdout, stderr, calls};
}

test("scoreboard date and reported period bounds intersect after one scoped request", async () => {
  const r = await invoke(["--from-date=2026-08-27", "--to-date=2026-09-03", "--min-period=1", "--max-period=1", "--conference=ACC"]);
  expect(r.exitCode).toBe(0); expect(r.stderr).toBe("");
  expect(r.calls).toEqual([[{ conference: "ACC" }]]);
  const d = parse(r.stdout);
  expect(d.scoreboard.map((g: { id: number }) => g.id)).toEqual([1]);
  expect(d.filters).toEqual({ from_date: "2026-08-27", to_date: "2026-09-03", min_period: 1, max_period: 1 });
});

for (const [flags, expected] of [
  [["--from-date=2026-08-27"], [1, 2]],
  [["--to-date=2026-08-27"], [0, 1]],
  [["--from-date=2026-08-27", "--to-date=2026-08-27"], [1]],
  [["--to-date=2026-01-01"], []],
] as [string[], number[]][]) {
  test(`scoreboard reported start-date window ${flags.join(" ")}`, async () => {
    const r = await invoke([...flags, "--conference=ACC", "--classification=fbs"]);
    expect(r.exitCode).toBe(0); expect(r.stderr).toBe("");
    expect(r.calls).toEqual([[{conference: "ACC", classification: "fbs"}]]);
    const d = parse(r.stdout);
    expect(d.count).toBe(expected.length);
    expect(d.scoreboard.map((g: {id: number}) => g.id)).toEqual(expected);
    expect(d.filters).toEqual(Object.fromEntries(flags.map(f => {
      const [name, value] = f.split("="); return [name!.slice(2).replaceAll("-", "_"), value];
    })));
    if (expected.includes(1)) expect(d.scoreboard.find((g: {id: number}) => g.id === 1).start_date).toBe(dates[1]);
    if (d.count) expect(d.scoreboard[0].betting.spread).toBe(-3.123456789);
  });
}
test("scoreboard dates intersect other filters and preserve unfiltered rows", async () => {
  const r = await invoke(["--from-date=2026-08-27", "--team-id=3", "--id=1", "--neutral-site=false"]);
  expect(r.exitCode).toBe(0); expect(parse(r.stdout).count).toBe(1);
  expect(parse(r.stdout).filters).toEqual({from_date: "2026-08-27", team_id: 3, id: 1, neutral_site: false});
  const all = parse((await invoke([])).stdout); expect(all.filters).toBeUndefined(); expect(all.count).toBe(5);
});
for (const flags of [["--from-date=2026-02-30"], ["--to-date=2026-13-01"],
  ["--from-date=2026-8-01"], ["--from-date="],
  ["--from-date=2026-09-01", "--to-date=2026-08-01"]]) {
  test(`invalid scoreboard dates fail before fetch: ${flags}`, async () => {
    const r = await invoke(flags); expect(r.exitCode).toBe(2); expect(r.stdout).toBe("");
    expect(parse(r.stderr).error).toBeDefined(); expect(r.calls).toEqual([]);
  });
}
test("scoreboard date help is offline", async () => {
  const r = await invoke(["--help"]); expect(r.calls).toEqual([]);
  expect(r.stdout).toContain("--from-date"); expect(r.stdout).toContain("--to-date");
});
