import { describe, expect, test } from "bun:test";
import type { CalendarWeek } from "cfbd";
import { parse } from "yaml";
import { runCli } from "../src/index";
import { createMockApi } from "./helpers/mock-api";

const rows: CalendarWeek[] = [
  [0, "regular", "2026-08-20T00:00:00Z"],
  [1, "regular", "2026-08-27T23:00:00-04:00"],
  [2, "regular", "2026-09-03T00:00:00Z"],
  [1, "postseason", "2026-08-27T00:00:00Z"],
  [3, "regular", "unknown"],
].map(([week, seasonType, startDate]) => ({
  season: 2026, week, seasonType, startDate,
  endDate: "2026-09-10T00:00:00Z", firstGameStart: "2026-09-04T00:00:00Z",
  lastGameStart: "2026-09-09T00:00:00Z",
})) as CalendarWeek[];

async function invoke(flags: string[]) {
  const requests: unknown[] = [];
  const mock = await createMockApi({ async calendar(query) { requests.push(query); return rows; } });
  let stdout = "", stderr = "";
  const exitCode = await runCli(["calendar", ...flags], { api: mock.api, environment: {},
    io: { stdout: v => { stdout += v; }, stderr: v => { stderr += v; } } });
  return { exitCode, stdout, stderr, requests };
}

describe("calendar start-date windows", () => {
  for (const [flags, weeks] of [
    [["--from-date", "2026-08-27"], [1, 2, 1]],
    [["--to-date", "2026-08-27"], [0, 1, 1]],
    [["--from-date", "2026-08-27", "--to-date", "2026-08-27"], [1, 1]],
    [["--from-date", "2026-08-27", "--to-date", "2026-08-27", "--season-type", "regular", "--min-week", "1"], [1]],
    [["--to-date", "2026-01-01"], []],
  ] as [string[], number[]][]) {
    test(`inclusive reported-date matching ${flags.join(" ")}`, async () => {
      const result = await invoke(["--year", "2026", ...flags]);
      expect(result.exitCode).toBe(0); expect(result.stderr).toBe("");
      expect(result.requests).toEqual([{ year: 2026 }]);
      const output = parse(result.stdout);
      expect(output.query).toEqual({ year: 2026 });
      expect(output.count).toBe(weeks.length);
      expect(output.calendar.map((r: { week: number }) => r.week)).toEqual(weeks);
      const filters = Object.fromEntries(Array.from({ length: flags.length / 2 }, (_, i) =>
        [flags[i*2]!.slice(2).replaceAll("-", "_"), flags[i*2] === "--min-week" ? Number(flags[i*2+1]) : flags[i*2+1]]));
      expect(output.filters).toEqual(filters);
      if (weeks.includes(1)) expect(output.calendar.find((r: { start_date: string }) => r.start_date.includes("-04:00"))?.start_date).toBe(rows[1]!.startDate);
    });
  }
  test("unfiltered calendar retains every provider value and no filters", async () => {
    const result = await invoke(["--year", "2026"]);
    expect(result.exitCode).toBe(0);
    const output = parse(result.stdout);
    expect(output.filters).toBeUndefined(); expect(output.count).toBe(rows.length);
    expect(output.calendar.map((r: { start_date: string }) => r.start_date)).toEqual(rows.map(r => r.startDate));
  });
  for (const flags of [
    ["--from-date", "2026-02-30"], ["--to-date", "2026-13-01"],
    ["--from-date", "2026-8-01"], ["--from-date", ""],
    ["--from-date", "2026-09-01", "--to-date", "2026-08-01"],
  ]) {
    test(`invalid dates fail before requests ${flags.join(" ")}`, async () => {
      const result = await invoke(["--year", "2026", ...flags]);
      expect(result.exitCode).toBe(2); expect(result.stdout).toBe("");
      expect(parse(result.stderr).error).toBeDefined(); expect(result.requests).toEqual([]);
    });
  }
  test("help documents start-date selection", async () => {
    const result = await invoke(["--help"]);
    expect(result.stdout).toContain("--from-date"); expect(result.stdout).toContain("--to-date");
    expect(result.stdout).toContain("week start"); expect(result.requests).toEqual([]);
  });
});
