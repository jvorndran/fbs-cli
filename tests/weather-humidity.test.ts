import { expect, test } from "bun:test";
import { parse } from "yaml";

import type { CfbdApi } from "../src/cfbd/api";
import { runCli } from "../src/index";

const rows = [0, 7.5, 12.123456789, null, undefined].map((humidity, i) => ({
  id: i+1, season: 2026, week: 0, homeTeam: "Home", awayTeam: "Away", gameIndoors: false,
  weatherCondition: "Clear", temperature: 72.123456789, windSpeed: 8.123456789, humidity,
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
  [["--min-humidity=7.5"], [2,3], {min_humidity: 7.5}],
  [["--max-humidity=0"], [1], {max_humidity: 0}],
  [["--min-humidity=7.5", "--max-humidity=7.5"], [2], {min_humidity: 7.5,max_humidity: 7.5}],
  [["--min-humidity=50"], [], {min_humidity: 50}],
] as const) {
  test(`weather humidity bounds ${flags.join(" ")} filter reported percent`, async () => {
    const r = await invoke(["--year=2026", "--week=0", "--team=Home", ...flags]);
    expect(r.exitCode).toBe(0); expect(r.stderr).toBe("");
    expect(r.calls).toEqual([[{year: 2026,week: 0,team: "Home"}]]);
    const d = parse(r.stdout);
    expect(d.filters).toEqual(filters); expect(d.count).toBe(ids.length);
    expect(d.weather.map((g: {game_id: number}) => g.game_id)).toEqual(ids);
    if (d.count) expect(d.weather[0].conditions.temperature_f).toBe(72.123456789);
  });
}

test("humidity bounds compose with existing conditions and leave provider values unchanged", async () => {
  const r = await invoke(["--game-id=3", "--min-humidity=12", "--max-humidity=13", "--indoors=false",
    "--weather-condition=clear", "--min-temperature=70", "--max-temperature=75", "--min-wind-speed=8", "--max-wind-speed=9"]);
  expect(r.exitCode).toBe(0); expect(r.calls).toEqual([[{gameId: 3}]]);
  expect(parse(r.stdout).weather[0].conditions.humidity_percent).toBe(12.123456789);
  expect(parse(r.stdout).weather[0].conditions.wind_speed_mph).toBe(8.123456789);
  const all = parse((await invoke(["--year=2026"])).stdout);
  expect(all.filters).toBeUndefined(); expect(all.count).toBe(5);
  expect(all.weather[3].conditions.humidity_percent).toBeUndefined();
});

for (const bound of ["min", "max"]) for (const value of ["NaN", "Infinity", "", "7percent"]) {
  test(`invalid ${bound}-humidity ${JSON.stringify(value)} fails before fetch`, async () => {
    const r = await invoke(["--year=2026", `--${bound}-humidity=${value}`]);
    expect(r.exitCode).not.toBe(0); expect(r.stdout).toBe(""); expect(r.calls).toEqual([]);
  });
}

test("reversed humidity bounds fail before fetch", async () => {
  const r = await invoke(["--year=2026", "--min-humidity=10", "--max-humidity=9"]);
  expect(r.exitCode).not.toBe(0); expect(r.stdout).toBe(""); expect(r.calls).toEqual([]);
  expect(parse(r.stderr).error.message).toContain("min-humidity must not exceed max-humidity");
});

test("weather humidity help is offline", async () => {
  const r = await invoke(["--help"]);
  expect(r.exitCode).toBe(0); expect(r.calls).toEqual([]);
  expect(r.stdout).toContain("--min-humidity"); expect(r.stdout).toContain("--max-humidity");
});
