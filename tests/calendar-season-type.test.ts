import { describe, expect, test } from "bun:test";
import type { CalendarWeek } from "cfbd";
import { parse } from "yaml";

import { runCli } from "../src/index";
import { createMockApi } from "./helpers/mock-api";

const types = ["regular", "postseason", "both", "allstar", "spring_regular", "spring_postseason"] as const;
const rows: CalendarWeek[] = types.flatMap(seasonType => [0, 1].map(week => ({
  season: 2026, week, seasonType,
  startDate: "2026-01-01T00:00:00Z", endDate: "2026-01-08T00:00:00Z",
  firstGameStart: "2026-01-02T00:00:00Z", lastGameStart: "2026-01-07T00:00:00Z",
})));

async function invoke(flags: string[]) {
  const requests: unknown[] = [];
  const mock = await createMockApi({
    async calendar(query) { requests.push(query); return rows; },
  });
  let stdout = "", stderr = "";
  const exitCode = await runCli(["calendar", ...flags], {
    api: mock.api, environment: {},
    io: { stdout: v => { stdout += v; }, stderr: v => { stderr += v; } },
  });
  return { exitCode, stdout, stderr, requests };
}

describe("calendar season type selection", () => {
  for (const seasonType of types) {
    test(`matches exact provider season type ${seasonType} with inclusive Week 0`, async () => {
      const result = await invoke(["--year", "2026", "--season-type", seasonType, "--min-week", "0", "--max-week", "0"]);
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe("");
      expect(result.requests).toEqual([{ year: 2026 }]);
      const output = parse(result.stdout);
      expect(output.query).toEqual({ year: 2026 });
      expect(output.filters).toEqual({ season_type: seasonType, min_week: 0, max_week: 0 });
      expect(output.count).toBe(1);
      expect(output.calendar[0]).toEqual({ season: 2026, week: 0, season_type: seasonType,
        start_date: rows[0]!.startDate, end_date: rows[0]!.endDate,
        first_game_start: rows[0]!.firstGameStart, last_game_start: rows[0]!.lastGameStart });
    });
  }

  test("unfiltered order and no-match counts are preserved", async () => {
    const all = await invoke(["--year", "2026"]);
    expect(all.exitCode).toBe(0);
    expect(parse(all.stdout).filters).toBeUndefined();
    expect(parse(all.stdout).calendar.map((r: { season_type: string }) => r.season_type)).toEqual(rows.map(r => r.seasonType));
    const empty = await invoke(["--year", "2026", "--season-type", "regular", "--min-week", "9"]);
    expect(empty.exitCode).toBe(0);
    expect(parse(empty.stdout).calendar).toEqual([]);
    expect(parse(empty.stdout).count).toBe(0);
    expect(empty.requests).toEqual([{ year: 2026 }]);
  });

  for (const flags of [["--year", "2026", "--season-type", "REGULAR"],
    ["--year", "2026", "--season-type", "unknown"], ["--season-type", "regular"],
    ["--year", "2026", "--season-type", "regular", "--min-week", "2", "--max-week", "0"]]) {
    test(`rejects invalid invocation ${flags.join(" ")}`, async () => {
      const result = await invoke(flags);
      expect(result.exitCode).toBe(2); expect(result.stdout).toBe("");
      expect(result.requests).toEqual([]); expect(parse(result.stderr).error).toBeDefined();
    });
  }

  test("help explains local exact matching", async () => {
    const result = await invoke(["--help"]);
    expect(result.stdout).toContain("--season-type");
    expect(result.stdout).toContain("exact");
    expect(result.requests).toEqual([]);
  });
});
