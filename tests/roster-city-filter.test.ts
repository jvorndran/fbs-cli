import { expect, test } from "bun:test";
import { parse } from "yaml";
import type { CfbdApi } from "../src/cfbd/api";
import { createProgram, runCli } from "../src/index";

async function invoke(flags: string[], rows: unknown[] = []) {
  const requests: unknown[] = [];
  const api = { async roster(q: unknown) { requests.push(q); return rows; } } as unknown as CfbdApi;
  let stdout = "", stderr = "";
  const code = await runCli(["roster", ...flags], { api, environment: {},
    io: { stdout: v => { stdout += v; }, stderr: v => { stderr += v; } } });
  return { code, stdout, stderr, requests };
}

test("roster city matches trimmed exact hometowns without changing queries or provider order", async () => {
  const rows = [{id: "b", homeCity: "Tallahassee", jersey: 0, homeLatitude: 30.123456789},
    {id: "partial", homeCity: "North Tallahassee"}, {id: "a", homeCity: "TALLAHASSEE"},
    {id: "null", homeCity: null}, {id: "missing"}, {id: "other", homeCity: "Miami"}];
  const all = await invoke([], rows);
  expect(parse(all.stdout).count).toBe(6); expect(parse(all.stdout).filters).toBeUndefined();
  const r = await invoke(["--year=2026", "--team=Example", "--city= tallahassee "], rows);
  expect(r.code).toBe(0); expect(r.stderr).toBe(""); expect(r.requests).toEqual([{year: 2026, team: "Example"}]);
  const d = parse(r.stdout);
  expect(d.players.map((p: {id: string}) => p.id)).toEqual(["b", "a"]);
  expect(d.count).toBe(2); expect(d.filters).toEqual({city: "tallahassee"});
  expect(d.players[0].jersey).toBe(0); expect(d.players[0].hometown.latitude).toBe(30.123456789);
});

test("city composes with every existing roster cohort and treats punctuation literally", async () => {
  const p = {id: "ok", firstName: "Sam", lastName: "Smith", homeCity: "St. Louis", homeState: "MO",
    homeCountry: "USA", position: "OL", jersey: 0, year: 3, height: 75, weight: 310};
  const rows = [p, ...Object.entries({homeCity: "StX Louis", homeState: "FL", homeCountry: "CA", position: "QB",
    jersey: 1, year: 1, height: 70, weight: 200, lastName: "Jones"}).map(([k,v], i) => ({...p, id: String(i), [k]: v}))];
  const r = await invoke(["--year=2026", "--classification=fbs", "--city=st. louis", "--state=MO", "--country=USA",
    "--name=smith", "--position=OL", "--jersey=0", "--min-class-year=2", "--min-height=75", "--min-weight=300"], rows);
  expect(r.code).toBe(0); expect(r.stderr).toBe(""); expect(r.requests).toEqual([{year: 2026, classification: "fbs"}]);
  expect(parse(r.stdout).players.map((p: {id: string}) => p.id)).toEqual(["ok"]);
  expect(createProgram().commands.find(c => c.name() === "roster")!.helpInformation()).toContain("--city");
});

test("blank hometown city fails before any provider call", async () => {
  const r = await invoke(["--city=   "]);
  expect(r.code).toBe(2); expect(r.stdout).toBe(""); expect(r.requests).toEqual([]);
  expect(parse(r.stderr).error.message).toContain("blank");
});
