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

test("venue coordinate bounds are inclusive and handle each axis independently", async () => {
  const rows = [{ id: 5, latitude: -90, longitude: -180 }, { id: 1, latitude: 0, longitude: 0 },
    { id: 3, latitude: 90, longitude: 180 }, { id: 9, latitude: null, longitude: 0 },
    { id: 7, latitude: 0 }, { id: 8 }];
  for (const [flags, ids] of [
    [[], [5, 1, 3, 9, 7, 8]], [["--max-latitude=0"], [5, 1, 7]],
    [["--min-latitude=0"], [1, 3, 7]], [["--min-longitude=0"], [1, 3, 9]],
    [["--max-longitude=0"], [5, 1, 9]],
    [["--min-latitude=-90", "--max-latitude=90", "--min-longitude=-180", "--max-longitude=180"], [5, 1, 3]],
    [["--min-latitude=0", "--max-latitude=0", "--min-longitude=0", "--max-longitude=0"], [1]],
  ] as [string[], number[]][]) {
    const r = await invoke(flags, rows);
    expect(r.exitCode).toBe(0); expect(r.stderr).toBe(""); expect(r.calls).toEqual([[]]);
    const d = parse(r.stdout); expect(d.venues.map((v: {id: number}) => v.id)).toEqual(ids);
    expect(d.count).toBe(ids.length); expect(d.query).toEqual({});
    if (!flags.length) expect(d.filters).toBeUndefined();
  }
});

test("venue geographic box intersects existing filters and preserves coordinate precision", async () => {
  const venue = { id: 42, name: "Example Stadium", latitude: 30.123456789, longitude: -84.123456789,
    constructionYear: 1950, city: "Tallahassee", state: "FL", dome: false, grass: true, capacity: 80000 };
  const rows = [venue, ...Object.entries({ latitude: 29, longitude: -85, name: "Other", city: "Miami", state: "GA",
    dome: true, grass: false, capacity: 1, constructionYear: 2000 }).map(([k, v], i) => ({...venue, id: 100 + i, [k]: v}))];
  const r = await invoke(["--min-latitude=30", "--max-latitude=31", "--min-longitude=-84.5", "--max-longitude=-84",
    "--name=stadium", "--city=tallahassee", "--state=fl", "--dome=false", "--grass=true",
    "--min-capacity=80000", "--max-capacity=80000", "--min-construction-year=1900", "--max-construction-year=1999"], rows);
  expect(r.exitCode).toBe(0); expect(r.stderr).toBe(""); expect(r.calls).toEqual([[]]);
  const d = parse(r.stdout); expect(d.count).toBe(1); expect(d.venues[0].id).toBe(42);
  expect(d.venues[0].latitude).toBe(venue.latitude); expect(d.venues[0].longitude).toBe(venue.longitude);
  expect(d.filters).toMatchObject({ min_latitude: 30, max_latitude: 31, min_longitude: -84.5, max_longitude: -84 });
  const help = createProgram().commands.find(c => c.name() === "venues")!.helpInformation();
  for (const name of ["min-latitude", "max-latitude", "min-longitude", "max-longitude"]) expect(help).toContain(`--${name}`);
});

for (const flags of [["--min-latitude=1", "--max-latitude=0"], ["--min-longitude=170", "--max-longitude=-170"],
  ["--min-latitude=-90.1"], ["--max-latitude=90.1"], ["--min-longitude=-180.1"], ["--max-longitude=180.1"],
  ["--min-latitude=NaN"], ["--max-longitude=Infinity"], ["--min-longitude="], ["--max-latitude=no"]]) {
  test(`invalid venue coordinate ${flags.join(" ")} fails before fetching`, async () => {
    const r = await invoke(flags); expect(r.exitCode).toBe(2); expect(r.stdout).toBe(""); expect(r.calls).toEqual([]);
    expect(parse(r.stderr).error).toBeDefined();
  });
}
