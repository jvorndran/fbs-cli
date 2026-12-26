import { expect, test } from "bun:test";
import { parse } from "yaml";

import type { CfbdApi } from "../src/cfbd/api";
import { runCli } from "../src/index";

const rows = [0, 7.5, 12.123456789, null, undefined].map((windSpeed, i) => ({
  id: i+1, season: 2026, week: 0, homeTeam: "Home", awayTeam: "Away", gameIndoors: false,
  weatherCondition: "Clear", temperature: 72.123456789, windSpeed,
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
  [["--min-wind-speed=7.5"], [2,3], {min_wind_speed: 7.5}],
  [["--max-wind-speed=0"], [1], {max_wind_speed: 0}],
  [["--min-wind-speed=7.5", "--max-wind-speed=7.5"], [2], {min_wind_speed: 7.5,max_wind_speed: 7.5}],
  [["--min-wind-speed=50"], [], {min_wind_speed: 50}],
] as const) {
  test(`weather wind bounds ${flags.join(" ")} filter reported mph`, async () => {
    const r = await invoke(["--year=2026", "--week=0", "--team=Home", ...flags]);
    expect(r.exitCode).toBe(0); expect(r.stderr).toBe("");
    expect(r.calls).toEqual([[{year: 2026,week: 0,team: "Home"}]]);
    const d = parse(r.stdout);
    expect(d.filters).toEqual(filters); expect(d.count).toBe(ids.length);
    expect(d.weather.map((g: {game_id: number}) => g.game_id)).toEqual(ids);
    if (d.count) expect(d.weather[0].conditions.temperature_f).toBe(72.123456789);
  });
}

test("wind bounds compose with existing conditions and leave provider values unchanged", async () => {
  const r = await invoke(["--game-id=3", "--min-wind-speed=12", "--max-wind-speed=13", "--indoors=false",
    "--weather-condition=clear", "--min-temperature=70", "--max-temperature=75"]);
  expect(r.exitCode).toBe(0); expect(r.calls).toEqual([[{gameId: 3}]]);
  expect(parse(r.stdout).weather[0].conditions.wind_speed_mph).toBe(12.123456789);
  const all = parse((await invoke(["--year=2026"])).stdout);
  expect(all.filters).toBeUndefined(); expect(all.count).toBe(5);
  expect(all.weather[3].conditions.wind_speed_mph).toBeUndefined();
});

for (const bound of ["min", "max"]) for (const value of ["NaN", "Infinity", "", "7mph"]) {
  test(`invalid ${bound}-wind-speed ${JSON.stringify(value)} fails before fetch`, async () => {
    const r = await invoke(["--year=2026", `--${bound}-wind-speed=${value}`]);
    expect(r.exitCode).not.toBe(0); expect(r.stdout).toBe(""); expect(r.calls).toEqual([]);
  });
}

test("reversed wind bounds fail before fetch", async () => {
  const r = await invoke(["--year=2026", "--min-wind-speed=10", "--max-wind-speed=9"]);
  expect(r.exitCode).not.toBe(0); expect(r.stdout).toBe(""); expect(r.calls).toEqual([]);
  expect(parse(r.stderr).error.message).toContain("min-wind-speed must not exceed max-wind-speed");
});

test("weather wind help is offline", async () => {
  const r = await invoke(["--help"]);
  expect(r.exitCode).toBe(0); expect(r.calls).toEqual([]);
  expect(r.stdout).toContain("--min-wind-speed"); expect(r.stdout).toContain("--max-wind-speed");
});
