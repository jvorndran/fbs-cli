import { expect, test } from "bun:test";
import { parse } from "yaml";

import type { CfbdApi } from "../src/cfbd/api";
import { runCli } from "../src/index";

const rows = [
  { id: 9, isInterim: false, attributionComplete: true, seasons: 4,
    record: { games: 50, winPercentage: 0.833333333 } },
  { id: 2, isInterim: true, attributionComplete: false, seasons: 0 },
  { id: 0, isInterim: false, attributionComplete: false, seasons: 2 },
  { id: 3, isInterim: true, attributionComplete: true, seasons: 4 },
  { id: 4, seasons: 5 },
  { id: 5, isInterim: null, attributionComplete: null, seasons: null },
  { id: 6 },
];

async function invoke(flags: readonly string[]) {
  const requests: unknown[] = [];
  const api = { async coachTenures(query: unknown) { requests.push(query); return rows; } } as unknown as CfbdApi;
  let stdout = "";
  let stderr = "";
  const exitCode = await runCli(["coaches", "tenures", ...flags], {
    api, environment: {},
    io: { stdout: (value) => { stdout += value; }, stderr: (value) => { stderr += value; } },
  });
  return { exitCode, stdout, stderr, requests };
}

test("tenure cohorts compose with provider filters and preserve IDs, record precision and order", async () => {
  const result = await invoke(["--coach-id", "9", "--year", "2025", "--team", "Florida State",
    "--active", "false", "--is-interim", "false", "--attribution-complete", "true",
    "--min-seasons", "4", "--max-seasons", "4"]);
  expect(result.exitCode).toBe(0);
  expect(result.stderr).toBe("");
  expect(result.requests).toEqual([{ coachId: 9, year: 2025, team: "Florida State", active: false }]);
  const output = parse(result.stdout);
  expect(output.query).toEqual({ coach_id: 9, year: 2025, team: "Florida State", active: false });
  expect(output.filters).toEqual({ is_interim: false, attribution_complete: true, min_seasons: 4, max_seasons: 4 });
  expect(output.count).toBe(1);
  expect(output.coach_tenures).toEqual([{
    id: 9, is_interim: false, attribution_complete: true, seasons: 4,
    record: { games: 50, win_percentage: 0.833333333 },
  }]);
});

for (const [flags, ids] of [
  [["--is-interim", "true"], [2, 3]],
  [["--is-interim", "false"], [9, 0]],
  [["--attribution-complete", "true"], [9, 3]],
  [["--attribution-complete", "false"], [2, 0]],
  [["--min-seasons", "4"], [9, 3, 4]],
  [["--max-seasons", "0"], [2]],
  [["--min-seasons", "0", "--max-seasons", "2"], [2, 0]],
  [["--min-seasons", "99"], []],
  [[], [9, 2, 0, 3, 4, 5, 6]],
] as const) {
  test(`tenure filters match only supplied fields: ${flags.join(" ")}`, async () => {
    const result = await invoke(flags);
    expect(result.exitCode).toBe(0);
    expect(result.stderr).toBe("");
    expect(result.requests).toEqual([{}]);
    const output = parse(result.stdout);
    expect(output.count).toBe(ids.length);
    expect(output.coach_tenures.map((row: { id: number }) => row.id)).toEqual([...ids]);
    if (flags.length === 0) expect(output.filters).toBeUndefined();
    const options: readonly string[] = flags;
    if (options.includes("0")) expect(output.filters).toHaveProperty(flags[0]!.slice(2).replaceAll("-", "_"), 0);
    if (options.includes("false")) expect(output.filters).toHaveProperty(flags[0]!.slice(2).replaceAll("-", "_"), false);
  });
}

for (const [flags, code] of [
  [["--min-seasons", "5", "--max-seasons", "4"], "invalid_query"],
  [["--min-seasons=-1"], "cli_parse_error"],
  [["--max-seasons", "1.5"], "cli_parse_error"],
  [["--min-seasons", "NaN"], "cli_parse_error"],
  [["--max-seasons", "9007199254740992"], "cli_parse_error"],
  [["--is-interim", "yes"], "cli_parse_error"],
  [["--attribution-complete", "0"], "cli_parse_error"],
] as const) {
  test(`invalid tenure filters fail before any request: ${flags.join(" ")}`, async () => {
    const result = await invoke(flags);
    expect(result.exitCode).toBe(2);
    expect(result.stdout).toBe("");
    expect(result.requests).toEqual([]);
    expect(parse(result.stderr).error.code).toBe(code);
  });
}

test("tenure leaf help exposes all new local filters", async () => {
  const result = await invoke(["--help"]);
  expect(result.exitCode).toBe(0);
  expect(result.stderr).toBe("");
  expect(result.requests).toEqual([]);
  for (const [flag, value] of [["--is-interim", "boolean"], ["--attribution-complete", "boolean"],
    ["--min-seasons", "number"], ["--max-seasons", "number"]]) {
    expect(result.stdout).toContain(`${flag} <${value}>`);
  }
});
