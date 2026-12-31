import { expect, test } from "bun:test";
import { parse } from "yaml";

import type { CfbdApi } from "../src/cfbd/api";
import { runCli } from "../src/index";
import fixture from "./fixtures/drives.json";

const rows = [4, 0, 9, null, undefined].map((plays, i) => ({
  ...fixture[0], id: `drive-${i}`, plays,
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
  [["--min-plays=4"], ["drive-0", "drive-2"], { min_plays: 4 }],
  [["--max-plays=0"], ["drive-1"], { max_plays: 0 }],
  [["--min-plays=0", "--max-plays=0"], ["drive-1"], { min_plays: 0, max_plays: 0 }],
  [["--min-plays=100"], [], { min_plays: 100 }],
] as const) {
  test(`drive play-count bounds ${flags.join(" ")}`, async () => {
    const r = await invoke(["--year=2026", "--week=0", "--team=Florida State", ...flags]);
    expect(r.exitCode).toBe(0); expect(r.stderr).toBe("");
    expect(r.calls).toEqual([[{ year: 2026, week: 0, team: "Florida State" }]]);
    const d = parse(r.stdout);
    expect(d.filters).toEqual(filters); expect(d.count).toBe(ids.length);
    expect(d.drives.map((row: {id: string}) => row.id)).toEqual(ids);
  });
}

test("drive play-count bounds compose with result and scoring and retain precision", async () => {
  const r = await invoke(["--year=2026", "--min-plays=0", "--max-plays=4", "--min-yards=75", "--result=td", "--scoring=true"]);
  expect(r.exitCode).toBe(0); expect(r.calls).toEqual([[{year: 2026}]]);
  const d = parse(r.stdout);
  expect(d.count).toBe(2); expect(d.drives[0].plays).toBe(4);
  expect(d.drives[0].start.offense_score).toBe(0);
  const all = parse((await invoke(["--year=2026"])).stdout);
  expect(all.filters).toBeUndefined(); expect(all.count).toBe(5);
  expect(all.drives[3].plays).toBeUndefined();
});

for (const bound of ["min", "max"]) for (const value of ["NaN", "Infinity", "", "7plays", "-1", "1.5", "9007199254740992"]) {
  test(`invalid ${bound}-plays ${JSON.stringify(value)} fails before fetch`, async () => {
    const r = await invoke(["--year=2026", `--${bound}-plays=${value}`]);
    expect(r.exitCode).not.toBe(0); expect(r.stdout).toBe(""); expect(r.calls).toEqual([]);
  });
}

test("drive play-count reversed range and missing year fail before fetch", async () => {
  const r = await invoke(["--year=2026", "--min-plays=2", "--max-plays=1"]);
  expect(r.exitCode).not.toBe(0); expect(r.stdout).toBe(""); expect(r.calls).toEqual([]);
  expect(parse(r.stderr).error.message).toContain("min-plays must not exceed max-plays");
  expect((await invoke(["--min-plays=0"])).calls).toEqual([]);
});

test("drive play-count help is offline", async () => {
  const r = await invoke(["--help"]);
  expect(r.exitCode).toBe(0); expect(r.calls).toEqual([]);
  expect(r.stdout).toContain("--min-plays"); expect(r.stdout).toContain("--max-plays");
});
