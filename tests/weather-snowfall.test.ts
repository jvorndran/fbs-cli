import { expect, test } from "bun:test";
import { parse } from "yaml";

import type { CfbdApi } from "../src/cfbd/api";
import { runCli } from "../src/index";

const rows = [0, 7.5, 12.123456789, null, undefined].map((snowfall, i) => ({
  id: i+1, season: 2026, week: 0, homeTeam: "Home", awayTeam: "Away", gameIndoors: false,
  weatherCondition: "Clear", temperature: 72.123456789, windSpeed: 8.123456789, humidity: 50.123456789, precipitation: 0.25, snowfall,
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
  [["--min-snowfall=7.5"], [2,3], {min_snowfall: 7.5}],
  [["--max-snowfall=0"], [1], {max_snowfall: 0}],
  [["--min-snowfall=7.5", "--max-snowfall=7.5"], [2], {min_snowfall: 7.5,max_snowfall: 7.5}],
  [["--min-snowfall=50"], [], {min_snowfall: 50}],
] as const) {
  test(`weather snowfall bounds ${flags.join(" ")} filter reported inches`, async () => {
    const r = await invoke(["--year=2026", "--week=0", "--team=Home", ...flags]);
    expect(r.exitCode).toBe(0); expect(r.stderr).toBe("");
    expect(r.calls).toEqual([[{year: 2026,week: 0,team: "Home"}]]);
    const d = parse(r.stdout);
    expect(d.filters).toEqual(filters); expect(d.count).toBe(ids.length);
    expect(d.weather.map((g: {game_id: number}) => g.game_id)).toEqual(ids);
    if (d.count) expect(d.weather[0].conditions.temperature_f).toBe(72.123456789);
  });
}

test("snowfall bounds compose with existing conditions and leave provider values unchanged", async () => {
  const r = await invoke(["--game-id=3", "--min-snowfall=12", "--max-snowfall=13", "--indoors=false",
    "--weather-condition=clear", "--min-temperature=70", "--max-temperature=75", "--min-wind-speed=8", "--max-wind-speed=9", "--min-humidity=50", "--max-humidity=51",
    "--min-precipitation=0.25", "--max-precipitation=0.25"]);
  expect(r.exitCode).toBe(0); expect(r.calls).toEqual([[{gameId: 3}]]);
  expect(parse(r.stdout).weather[0].conditions.snowfall_inches).toBe(12.123456789);
  expect(parse(r.stdout).weather[0].conditions.wind_speed_mph).toBe(8.123456789);
  expect(parse(r.stdout).weather[0].conditions.humidity_percent).toBe(50.123456789);
  expect(parse(r.stdout).weather[0].conditions.precipitation_inches).toBe(0.25);
  const all = parse((await invoke(["--year=2026"])).stdout);
  expect(all.filters).toBeUndefined(); expect(all.count).toBe(5);
  expect(all.weather[3].conditions.snowfall_inches).toBeUndefined();
});

for (const bound of ["min", "max"]) for (const value of ["NaN", "Infinity", "", "7inches"]) {
  test(`invalid ${bound}-snowfall ${JSON.stringify(value)} fails before fetch`, async () => {
    const r = await invoke(["--year=2026", `--${bound}-snowfall=${value}`]);
    expect(r.exitCode).not.toBe(0); expect(r.stdout).toBe(""); expect(r.calls).toEqual([]);
  });
}

test("reversed snowfall bounds fail before fetch", async () => {
  const r = await invoke(["--year=2026", "--min-snowfall=10", "--max-snowfall=9"]);
  expect(r.exitCode).not.toBe(0); expect(r.stdout).toBe(""); expect(r.calls).toEqual([]);
  expect(parse(r.stderr).error.message).toContain("min-snowfall must not exceed max-snowfall");
});

test("weather snowfall help is offline", async () => {
  const r = await invoke(["--help"]);
  expect(r.exitCode).toBe(0); expect(r.calls).toEqual([]);
  expect(r.stdout).toContain("--min-snowfall"); expect(r.stdout).toContain("--max-snowfall");
});
