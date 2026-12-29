import { expect, test } from "bun:test";
import { parse } from "yaml";

import type { CfbdApi } from "../src/cfbd/api";
import { runCli } from "../src/index";

const rows = [0, 7.5, 12.123456789, null, undefined].map((precipitation, i) => ({
  id: i+1, season: 2026, week: 0, homeTeam: "Home", awayTeam: "Away", gameIndoors: false,
  weatherCondition: "Clear", temperature: 72.123456789, windSpeed: 8.123456789, precipitation,
}));

async function invoke(flags: string[]) {
  const calls: unknown[][] = [];
  const api = {async weather(...args: unknown[]) { calls.push(args); return rows; }} as unknown as CfbdApi;
  let stdout = "", stderr = "";
  const exitCode = await runCli(["games", "weather", ...flags], {api, environment: {},
    io: {stdout: v => {stdout += v;}, stderr: v => {stderr += v;}}});
  return {exitCode, stdout, stderr, calls};
}

for (const [flags, ids, filters] of [
  [["--min-precipitation=7.5"], [2,3], {min_precipitation: 7.5}],
  [["--max-precipitation=0"], [1], {max_precipitation: 0}],
  [["--min-precipitation=7.5", "--max-precipitation=7.5"], [2], {min_precipitation: 7.5,max_precipitation: 7.5}],
  [["--min-precipitation=50"], [], {min_precipitation: 50}],
] as const) {
  test(`weather precipitation bounds ${flags.join(" ")} filter reported inches`, async () => {
    const r = await invoke(["--year=2026", "--week=0", "--team=Home", ...flags]);
    expect(r.exitCode).toBe(0); expect(r.stderr).toBe("");
    expect(r.calls).toEqual([[{year: 2026,week: 0,team: "Home"}]]);
    const d = parse(r.stdout);
    expect(d.filters).toEqual(filters); expect(d.count).toBe(ids.length);
    expect(d.weather.map((g: {game_id: number}) => g.game_id)).toEqual(ids);
    if (d.count) expect(d.weather[0].conditions.temperature_f).toBe(72.123456789);
  });
}

test("precipitation bounds compose with existing conditions and leave provider values unchanged", async () => {
  const r = await invoke(["--game-id=3", "--min-precipitation=12", "--max-precipitation=13", "--indoors=false",
    "--weather-condition=clear", "--min-temperature=70", "--max-temperature=75", "--min-wind-speed=8", "--max-wind-speed=9"]);
  expect(r.exitCode).toBe(0); expect(r.calls).toEqual([[{gameId: 3}]]);
  expect(parse(r.stdout).weather[0].conditions.precipitation_inches).toBe(12.123456789);
  expect(parse(r.stdout).weather[0].conditions.wind_speed_mph).toBe(8.123456789);
  const all = parse((await invoke(["--year=2026"])).stdout);
  expect(all.filters).toBeUndefined(); expect(all.count).toBe(5);
  expect(all.weather[3].conditions.precipitation_inches).toBeUndefined();
});

for (const bound of ["min", "max"]) for (const value of ["NaN", "Infinity", "", "7inches"]) {
  test(`invalid ${bound}-precipitation ${JSON.stringify(value)} fails before fetch`, async () => {
    const r = await invoke(["--year=2026", `--${bound}-precipitation=${value}`]);
    expect(r.exitCode).not.toBe(0); expect(r.stdout).toBe(""); expect(r.calls).toEqual([]);
  });
}

test("reversed precipitation bounds fail before fetch", async () => {
  const r = await invoke(["--year=2026", "--min-precipitation=10", "--max-precipitation=9"]);
  expect(r.exitCode).not.toBe(0); expect(r.stdout).toBe(""); expect(r.calls).toEqual([]);
  expect(parse(r.stderr).error.message).toContain("min-precipitation must not exceed max-precipitation");
});

test("weather precipitation help is offline", async () => {
  const r = await invoke(["--help"]);
  expect(r.exitCode).toBe(0); expect(r.calls).toEqual([]);
  expect(r.stdout).toContain("--min-precipitation"); expect(r.stdout).toContain("--max-precipitation");
});
