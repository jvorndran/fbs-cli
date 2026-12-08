import { expect, test } from "bun:test";
import { parse } from "yaml";
import type { CfbdApi } from "../src/cfbd/api";
import { createProgram, runCli } from "../src/index";

async function invoke(flags: string[], rows: unknown[] = []) {
  const requests: unknown[] = [];
  const api = { async roster(q: unknown) { requests.push(q); return rows; } } as unknown as CfbdApi;
  let stdout = "", stderr = "";
  const code = await runCli(["roster", ...flags], { api, environment: {},
    io: {stdout: v => { stdout += v; }, stderr: v => { stderr += v; }} });
  return {code, stdout, stderr, requests};
}

test("jersey ranges include both bounds and zero while preserving provider order and missing defaults", async () => {
  const rows = [{id: "b", jersey: 10}, {id: "z", jersey: 0}, {id: "a", jersey: 99},
    {id: "n", jersey: null}, {id: "m"}];
  for (const [flags, ids] of [
    [[], ["b", "z", "a", "n", "m"]], [["--min-jersey=0", "--max-jersey=10"], ["b", "z"]],
    [["--max-jersey=0"], ["z"]], [["--min-jersey=10"], ["b", "a"]],
    [["--min-jersey=10", "--max-jersey=10"], ["b"]],
    [["--min-jersey=10", "--max-jersey=99", "--jersey=99"], ["a"]],
    [["--max-jersey=10", "--jersey=99"], []],
  ] as [string[], string[]][]) {
    const r = await invoke(["--year=2026", "--team=Example", ...flags], rows);
    expect(r.code).toBe(0); expect(r.stderr).toBe(""); expect(r.requests).toEqual([{year: 2026, team: "Example"}]);
    const d = parse(r.stdout);
    expect(d.players.map((p: {id: string}) => p.id)).toEqual(ids); expect(d.count).toBe(ids.length);
    if (!flags.length) expect(d.filters).toBeUndefined();
    if (flags.includes("--max-jersey=0")) {
      expect(d.filters.max_jersey).toBe(0); expect(d.players[0].jersey).toBe(0);
    }
  }
});

test("jersey ranges compose with city and existing cohorts without entering provider queries", async () => {
  const p = {id: "ok", firstName: "Sam", lastName: "Smith", homeCity: "Tallahassee", homeState: "FL",
    homeCountry: "USA", position: "OL", jersey: 55, year: 3, height: 75, weight: 310};
  const rows = [p, ...Object.entries({jersey: 1, homeCity: "Miami", homeState: "MO", homeCountry: "CA", position: "QB",
    year: 1, height: 70, weight: 200, lastName: "Jones"}).map(([k,v], i) => ({...p, id: String(i), [k]: v}))];
  const r = await invoke(["--year=2026", "--classification=fbs", "--min-jersey=50", "--max-jersey=79",
    "--city=tallahassee", "--state=FL", "--country=USA", "--name=smith", "--position=OL",
    "--class-year=3", "--min-height=75", "--min-weight=300"], rows);
  expect(r.code).toBe(0); expect(r.stderr).toBe(""); expect(r.requests).toEqual([{year: 2026, classification: "fbs"}]);
  const d = parse(r.stdout);
  expect(d.players.map((p: {id: string}) => p.id)).toEqual(["ok"]);
  expect(d.filters.min_jersey).toBe(50); expect(d.filters.max_jersey).toBe(79);
  const help = createProgram().commands.find(c => c.name() === "roster")!.helpInformation();
  expect(help).toContain("--min-jersey"); expect(help).toContain("--max-jersey");
});

for (const flags of [["--min-jersey=10", "--max-jersey=9"], ["--min-jersey=-1"], ["--max-jersey=1.5"],
  ["--min-jersey=NaN"], ["--max-jersey=Infinity"], ["--max-jersey=9007199254740992"], ["--min-jersey="]]) {
  test(`invalid jersey range ${flags.join(" ")} fails before requesting`, async () => {
    const r = await invoke(flags);
    expect(r.code).toBe(2); expect(r.stdout).toBe(""); expect(r.requests).toEqual([]);
    expect(parse(r.stderr).error).toBeDefined();
  });
}
