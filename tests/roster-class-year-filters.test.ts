import { expect, test } from "bun:test";
import { parse } from "yaml";
import type { CfbdApi } from "../src/cfbd/api";
import { createProgram, runCli } from "../src/index";

async function invoke(flags: string[], rows: unknown[] = []) {
  const requests: unknown[] = [];
  const api = { async roster(query: unknown) { requests.push(query); return rows; } } as unknown as CfbdApi;
  let stdout = "", stderr = "";
  const exitCode = await runCli(["roster", ...flags], {
    api, environment: {}, io: { stdout: v => { stdout += v; }, stderr: v => { stderr += v; } },
  });
  return { exitCode, stdout, stderr, requests };
}

test("class-year ranges preserve zero, order, missing defaults and exact class-year intersections", async () => {
  const rows = [{ id: "z", year: 0 }, { id: "b", year: 2 }, { id: "a", year: 3 }, { id: "n", year: null }, { id: "m" }];
  for (const [flags, ids] of [
    [[], ["z", "b", "a", "n", "m"]], [["--min-class-year=0", "--max-class-year=2"], ["z", "b"]],
    [["--max-class-year=0"], ["z"]], [["--min-class-year=2"], ["b", "a"]],
    [["--min-class-year=2", "--max-class-year=2"], ["b"]],
    [["--min-class-year=2", "--max-class-year=3", "--class-year=3"], ["a"]],
    [["--min-class-year=3", "--class-year=2"], []],
  ] as [string[], string[]][]) {
    const r = await invoke(["--year=2026", "--team=Example", ...flags], rows);
    expect(r.exitCode).toBe(0); expect(r.stderr).toBe(""); expect(r.requests).toEqual([{ year: 2026, team: "Example" }]);
    const d = parse(r.stdout); expect(d.players.map((p: {id: string}) => p.id)).toEqual(ids); expect(d.count).toBe(ids.length);
    if (!flags.length) expect(d.filters).toBeUndefined();
    if (ids.includes("z")) expect(d.players[0].year).toBe(0);
  }
});

test("class-year ranges compose with existing roster filters and stay out of provider queries", async () => {
  const player = { id: "ok", year: 3, firstName: "Sam", lastName: "Smith", position: "OL", jersey: 0,
    homeState: "FL", homeCountry: "USA", height: 75, weight: 310 };
  const rows = [player, ...Object.entries({ year: 1, lastName: "Other", position: "QB", jersey: 1,
    homeState: "GA", homeCountry: "CA", height: 60, weight: 190 }).map(([k,v], i) => ({...player, id: String(i), [k]: v}))];
  const r = await invoke(["--year=2026", "--classification=fbs", "--team=Example", "--min-class-year=2", "--max-class-year=4",
    "--name=smith", "--position=OL", "--jersey=0", "--state=FL", "--country=USA", "--min-height=75", "--min-weight=300"], rows);
  expect(r.exitCode).toBe(0); expect(r.stderr).toBe("");
  expect(r.requests).toEqual([{year: 2026, classification: "fbs", team: "Example"}]);
  const d = parse(r.stdout); expect(d.count).toBe(1); expect(d.players[0].id).toBe("ok");
  expect(d.filters.min_class_year).toBe(2); expect(d.filters.max_class_year).toBe(4);
  const help = createProgram().commands.find(c => c.name() === "roster")!.helpInformation();
  expect(help).toContain("--min-class-year"); expect(help).toContain("--max-class-year");
});

for (const flags of [["--min-class-year=3", "--max-class-year=2"], ["--min-class-year=-1"],
  ["--max-class-year=1.5"], ["--min-class-year=NaN"], ["--max-class-year=Infinity"],
  ["--max-class-year=9007199254740992"], ["--min-class-year="]]) {
  test(`invalid class year ${flags.join(" ")} fails before fetching`, async () => {
    const r = await invoke(flags); expect(r.exitCode).toBe(2); expect(r.stdout).toBe(""); expect(r.requests).toEqual([]);
    expect(parse(r.stderr).error).toBeDefined();
  });
}
