import { describe, expect, test } from "bun:test";
import type { DraftPosition } from "cfbd";
import { parse } from "yaml";

import { runCli } from "../src/index";
import { createMockApi } from "./helpers/mock-api";

const rows: DraftPosition[] = [
  { name: "Quarterback", abbreviation: "QB" },
  { name: "Running Back", abbreviation: "RB" },
  { name: "Defensive Back", abbreviation: "DB" },
  { name: "Kicker", abbreviation: "K" },
];

async function invoke(flags: string[]) {
  const requests: unknown[][] = [];
  const mock = await createMockApi({
    async draftPositions(...args) { requests.push(args); return rows; },
  });
  let stdout = "", stderr = "";
  const exitCode = await runCli(["draft", "positions", ...flags], {
    api: mock.api, environment: {},
    io: { stdout: v => { stdout += v; }, stderr: v => { stderr += v; } },
  });
  return { exitCode, stdout, stderr, requests };
}

describe("draft position discovery", () => {
  test("intersects normalized name and abbreviation after one query-free request", async () => {
    const result = await invoke(["--name", " BACK ", "--abbreviation", " rb "]);
    expect(result.exitCode).toBe(0);
    expect(result.stderr).toBe("");
    expect(result.requests).toEqual([[]]);
    expect(parse(result.stdout)).toEqual({
      command: "draft positions", endpoint: "/draft/positions", query: {},
      filters: { name: "BACK", abbreviation: "rb" }, count: 1,
      draft_positions: [{ name: "Running Back", abbreviation: "RB" }],
    });
  });

  for (const [flags, abbreviations] of [
    [["--name", "back"], ["QB", "RB", "DB"]],
    [["--abbreviation", "QB"], ["QB"]],
    [["--abbreviation", "B"], []],
    [["--name", ".*"], []],
    [["--name", "QB"], []],
    [["--name", "Kicker", "--abbreviation", "QB"], []],
    [[], ["QB", "RB", "DB", "K"]],
  ] as const) {
    test(`selects ${flags.join(" ")} preserving provider values and order`, async () => {
      const result = await invoke([...flags]);
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe("");
      expect(result.requests).toEqual([[]]);
      const output = parse(result.stdout);
      expect(output.query).toEqual({});
      expect(output.count).toBe(abbreviations.length);
      expect(output.draft_positions).toEqual(rows.filter(r => abbreviations.some(a => a === r.abbreviation)));
      if (flags.length === 0) expect(output.filters).toBeUndefined();
    });
  }

  for (const flag of ["--name", "--abbreviation"]) {
    test(`rejects blank ${flag} before fetching`, async () => {
      const result = await invoke([flag, " \t "]);
      expect(result.exitCode).toBe(2);
      expect(result.stdout).toBe("");
      expect(result.requests).toEqual([]);
      expect(parse(result.stderr).error.code).toBe("invalid_query");
    });
  }

  test("help documents local discovery without fetching", async () => {
    const result = await invoke(["--help"]);
    expect(result.stdout).toContain("--name");
    expect(result.stdout).toContain("--abbreviation");
    expect(result.stdout).toContain("All filters are local");
    expect(result.requests).toEqual([]);
  });
});
