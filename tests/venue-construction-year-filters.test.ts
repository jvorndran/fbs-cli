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

test("construction year cohorts keep inclusive boundaries, zero, order and unavailable defaults", async () => {
  const rows = [{ id: 9, constructionYear: 0 }, { id: 3, constructionYear: 1950 },
    { id: 1, constructionYear: 2000 }, { id: 7, constructionYear: null }, { id: 8 }];
  for (const [flags, ids] of [
    [[], [9, 3, 1, 7, 8]], [["--max-construction-year=0"], [9]],
    [["--min-construction-year=1950"], [3, 1]],
    [["--min-construction-year=0", "--max-construction-year=1950"], [9, 3]],
    [["--min-construction-year=1950", "--max-construction-year=1950"], [3]],
    [["--min-construction-year=2001"], []],
  ] as [string[], number[]][]) {
    const r = await invoke(flags, rows);
    expect(r.exitCode).toBe(0); expect(r.stderr).toBe(""); expect(r.calls).toEqual([[]]);
    const d = parse(r.stdout); expect(d.venues.map((v: {id: number}) => v.id)).toEqual(ids); expect(d.count).toBe(ids.length);
    expect(d.query).toEqual({});
    if (!flags.length) expect(d.filters).toBeUndefined();
    if (ids.includes(9)) expect(d.venues[0].construction_year).toBe(0);
  }
});

test("construction year cohorts compose with all venue filters without changing the request", async () => {
  const venue = { id: 42, name: "Example Stadium", constructionYear: 1950, city: "Tallahassee", state: "FL",
    dome: false, grass: true, capacity: 80000, latitude: 30.123456789, elevation: "42.123456789" };
  const rows = [venue, ...Object.entries({ name: "Other", constructionYear: 2000, city: "Miami", state: "GA",
    dome: true, grass: false, capacity: 1 }).map(([k, v], i) => ({...venue, id: 100 + i, [k]: v}))];
  const r = await invoke(["--min-construction-year=1900", "--max-construction-year=1999", "--name=stadium",
    "--city=tallahassee", "--state=fl", "--dome=false", "--grass=true", "--min-capacity=80000", "--max-capacity=80000"], rows);
  expect(r.exitCode).toBe(0); expect(r.stderr).toBe(""); expect(r.calls).toEqual([[]]);
  const d = parse(r.stdout); expect(d.count).toBe(1); expect(d.venues[0].id).toBe(42);
  expect(d.venues[0].latitude).toBe(venue.latitude); expect(d.venues[0].elevation).toBe(venue.elevation);
  expect(d.filters.min_construction_year).toBe(1900); expect(d.filters.max_construction_year).toBe(1999);
  const help = createProgram().commands.find(c => c.name() === "venues")!.helpInformation();
  expect(help).toContain("--min-construction-year"); expect(help).toContain("--max-construction-year");
});

for (const flags of [["--min-construction-year=2000", "--max-construction-year=1900"],
  ["--min-construction-year=-1"], ["--max-construction-year=1.5"], ["--min-construction-year=NaN"],
  ["--max-construction-year=Infinity"], ["--max-construction-year=9007199254740992"], ["--min-construction-year="]]) {
  test(`invalid construction year ${flags.join(" ")} fails before fetching`, async () => {
    const r = await invoke(flags); expect(r.exitCode).toBe(2); expect(r.stdout).toBe(""); expect(r.calls).toEqual([]);
    expect(parse(r.stderr).error).toBeDefined();
  });
}
