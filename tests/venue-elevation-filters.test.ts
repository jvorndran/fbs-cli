import { expect, test } from "bun:test";
import { parse } from "yaml";
import type { CfbdApi } from "../src/cfbd/api";
import { createProgram, runCli } from "../src/index";

async function invoke(flags: string[], rows: unknown[] = []) {
  const calls: unknown[][] = [];
  const api = { async venues(...args: unknown[]) { calls.push(args); return rows; } } as unknown as CfbdApi;
  let stdout = "", stderr = "";
  const exitCode = await runCli(["venues", ...flags], {
    api, environment: {}, io: { stdout: v => { stdout += v; }, stderr: v => { stderr += v; } },
  });
  return { exitCode, stdout, stderr, calls };
}

test("venue elevation bounds compare decimal strings inclusively without rewriting them", async () => {
  const values = ["-12.5", "0", " 100.12500 ", "+200", ".5", "1.", "", " ", "100 feet", "0x10", "1e3", "NaN", "Infinity", null];
  const rows = [...values.map((elevation, id) => ({ id, elevation })), { id: 99 }];
  for (const [flags, ids] of [
    [[], [...values.keys(), 99]], [["--min-elevation=0"], [1, 2, 3, 4, 5]],
    [["--max-elevation=0"], [0, 1]], [["--min-elevation=0", "--max-elevation=0"], [1]],
    [["--min-elevation=100.125", "--max-elevation=100.125"], [2]],
    [["--min-elevation=300"], []],
  ] as [string[], number[]][]) {
    const r = await invoke(flags, rows); expect(r.exitCode).toBe(0); expect(r.stderr).toBe("");
    expect(r.calls).toEqual([[]]); const d = parse(r.stdout);
    expect(d.query).toEqual({}); expect(d.count).toBe(ids.length);
    expect(d.venues.map((v: { id: number }) => v.id)).toEqual(ids);
    for (const venue of d.venues) if (venue.id < values.length && values[venue.id] !== null) {
      expect(venue.elevation).toBe(values[venue.id]);
    }
    if (!flags.length) expect(d.filters).toBeUndefined();
  }
});

test("elevation filters compose with existing venue filters and echo bounds", async () => {
  const venue = { id: 42, name: "Hill Stadium", city: "Denver", elevation: "5280.000", capacity: 50000, dome: false };
  const r = await invoke(["--min-elevation=5000", "--max-elevation=6000", "--name=hill", "--city=denver", "--dome=false", "--min-capacity=40000"],
    [venue, { ...venue, id: 43, elevation: "0" }, { ...venue, id: 44, city: "Other" }]);
  expect(r.exitCode).toBe(0); expect(r.calls).toEqual([[]]); const d = parse(r.stdout);
  expect(d.venues).toEqual([venue]); expect(d.filters).toMatchObject({ min_elevation: 5000, max_elevation: 6000 });
  const help = createProgram().commands.find(c => c.name() === "venues")!.helpInformation();
  expect(help).toContain("--min-elevation"); expect(help).toContain("--max-elevation");
});

for (const flags of [["--min-elevation=2", "--max-elevation=1"], ["--min-elevation=NaN"], ["--max-elevation=Infinity"], ["--min-elevation="], ["--max-elevation=no"]]) {
  test(`invalid elevation ${flags.join(" ")} fails before fetching`, async () => {
    const r = await invoke(flags); expect(r.exitCode).toBe(2); expect(r.stdout).toBe("");
    expect(r.calls).toEqual([]); expect(parse(r.stderr).error).toBeDefined();
  });
}
