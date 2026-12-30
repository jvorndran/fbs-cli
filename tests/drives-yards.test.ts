import { expect, test } from "bun:test";
import { parse } from "yaml";

import type { CfbdApi } from "../src/cfbd/api";
import { runCli } from "../src/index";
import fixture from "./fixtures/drives.json";

const rows = [-12.123456789, 0, 75, null, undefined].map((yards, i) => ({
  ...fixture[0], id: `drive-${i}`, yards,
}));

async function invoke(flags: string[]) {
  const calls: unknown[][] = [];
  const api = { async drives(...args: unknown[]) { calls.push(args); return rows; } } as unknown as CfbdApi;
  let stdout = "", stderr = "";
  const exitCode = await runCli(["drives", ...flags], { api, environment: {},
    io: { stdout: v => { stdout += v; }, stderr: v => { stderr += v; } } });
  return { exitCode, stdout, stderr, calls };
}

for (const [flags, ids, filters] of [
  [["--min-yards=0"], ["drive-1", "drive-2"], { min_yards: 0 }],
  [["--max-yards=0"], ["drive-0", "drive-1"], { max_yards: 0 }],
  [["--min-yards=0", "--max-yards=0"], ["drive-1"], { min_yards: 0, max_yards: 0 }],
  [["--min-yards=100"], [], { min_yards: 100 }],
] as const) {
  test(`drive yardage bounds ${flags.join(" ")}`, async () => {
    const r = await invoke(["--year=2026", "--week=0", "--team=Florida State", ...flags]);
    expect(r.exitCode).toBe(0); expect(r.stderr).toBe("");
    expect(r.calls).toEqual([[{ year: 2026, week: 0, team: "Florida State" }]]);
    const d = parse(r.stdout);
    expect(d.filters).toEqual(filters); expect(d.count).toBe(ids.length);
    expect(d.drives.map((row: {id: string}) => row.id)).toEqual(ids);
  });
}

test("drive yardage bounds compose with result and scoring and retain precision", async () => {
  const r = await invoke(["--year=2026", "--max-yards=0", "--result=td", "--scoring=true"]);
  expect(r.exitCode).toBe(0); expect(r.calls).toEqual([[{year: 2026}]]);
  const d = parse(r.stdout);
  expect(d.count).toBe(2); expect(d.drives[0].yards).toBe(-12.123456789);
  expect(d.drives[0].start.offense_score).toBe(0);
  const all = parse((await invoke(["--year=2026"])).stdout);
  expect(all.filters).toBeUndefined(); expect(all.count).toBe(5);
  expect(all.drives[3].yards).toBeUndefined();
});

for (const bound of ["min", "max"]) for (const value of ["NaN", "Infinity", "", "7yards"]) {
  test(`invalid ${bound}-yards ${JSON.stringify(value)} fails before fetch`, async () => {
    const r = await invoke(["--year=2026", `--${bound}-yards=${value}`]);
    expect(r.exitCode).not.toBe(0); expect(r.stdout).toBe(""); expect(r.calls).toEqual([]);
  });
}

test("drive yardage reversed range and missing year fail before fetch", async () => {
  const r = await invoke(["--year=2026", "--min-yards=2", "--max-yards=1"]);
  expect(r.exitCode).not.toBe(0); expect(r.stdout).toBe(""); expect(r.calls).toEqual([]);
  expect(parse(r.stderr).error.message).toContain("min-yards must not exceed max-yards");
  expect((await invoke(["--min-yards=0"])).calls).toEqual([]);
});

test("drive yardage help is offline", async () => {
  const r = await invoke(["--help"]);
  expect(r.exitCode).toBe(0); expect(r.calls).toEqual([]);
  expect(r.stdout).toContain("--min-yards"); expect(r.stdout).toContain("--max-yards");
});
