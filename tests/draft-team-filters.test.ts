import { describe, expect, test } from "bun:test";
import type { DraftTeam } from "cfbd";
import { parse } from "yaml";

import { createProgram, runCli } from "../src/index";
import { createMockApi } from "./helpers/mock-api";

const rows: DraftTeam[] = [
  { location: "New York", nickname: "Giants", displayName: "New York Giants", logo: "giants.svg" },
  { location: "New York", nickname: "Jets", displayName: null, logo: null },
  { location: "Green Bay", nickname: "Packers", displayName: "Green Bay Packers", logo: null },
  { location: "Historical", nickname: null, displayName: null, logo: null },
];

async function invoke(flags: string[]) {
  const requests: unknown[][] = [];
  const mock = await createMockApi({
    async draftTeams(...args) { requests.push(args); return rows; },
  });
  let stdout = "", stderr = "";
  const exitCode = await runCli(["draft", "teams", ...flags], {
    api: mock.api, environment: {},
    io: { stdout: v => { stdout += v; }, stderr: v => { stderr += v; } },
  });
  return { exitCode, stdout, stderr, requests };
}

describe("draft team discovery", () => {
  test("intersects name and exact location locally after one query-free request", async () => {
    const result = await invoke(["--name", " GIANT ", "--location", " new york "]);
    expect(result.exitCode).toBe(0);
    expect(result.stderr).toBe("");
    expect(result.requests).toEqual([[]]);
    expect(parse(result.stdout)).toEqual({
      command: "draft teams", endpoint: "/draft/teams", query: {},
      filters: { name: "GIANT", location: "new york" }, count: 1,
      draft_teams: [{ location: "New York", nickname: "Giants", display_name: "New York Giants", logo: "giants.svg" }],
    });
  });

  for (const [flags, locations] of [
    [["--name", "jets"], ["New York"]],
    [["--name", "New"], ["New York", "New York"]],
    [["--name", "bay pack"], ["Green Bay"]],
    [["--name", "historical"], ["Historical"]],
    [["--name", ".*"], []],
    [["--location", "new"], []],
    [["--location", "NEW YORK"], ["New York", "New York"]],
    [["--name", "Packers", "--location", "New York"], []],
  ] as const) {
    test(`selects ${flags.join(" ")} preserving row order and nullable field behavior`, async () => {
      const result = await invoke([...flags]);
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe("");
      expect(result.requests).toEqual([[]]);
      const output = parse(result.stdout);
      expect(output.query).toEqual({});
      expect(output.count).toBe(locations.length);
      expect(output.draft_teams.map((row: DraftTeam) => row.location)).toEqual([...locations]);
    });
  }

  test("unfiltered results retain all provider rows and values", async () => {
    const result = await invoke([]);
    const output = parse(result.stdout);
    expect(result.exitCode).toBe(0);
    expect(result.requests).toEqual([[]]);
    expect(output.filters).toBeUndefined();
    expect(output.count).toBe(4);
    expect(output.draft_teams).toEqual([
      { location: "New York", nickname: "Giants", display_name: "New York Giants", logo: "giants.svg" },
      { location: "New York", nickname: "Jets" },
      { location: "Green Bay", nickname: "Packers", display_name: "Green Bay Packers" },
      { location: "Historical" },
    ]);
  });

  for (const flag of ["--name", "--location"]) {
    test(`rejects blank ${flag} before fetching`, async () => {
      const result = await invoke([flag, " \t "]);
      expect(result.exitCode).toBe(2);
      expect(result.stdout).toBe("");
      expect(result.requests).toEqual([]);
      expect(parse(result.stderr).error.code).toBe("invalid_query");
    });
  }

  test("help exposes local filters without a provider request", async () => {
    const draft = createProgram().commands.find(c => c.name() === "draft")!;
    const teams = draft.commands.find(c => c.name() === "teams")!;
    for (const flag of ["--name", "--location"]) expect(teams.helpInformation()).toContain(flag);
    const result = await invoke(["--help"]);
    expect(result.stdout).toContain("All filters are local");
    expect(result.requests).toEqual([]);
  });
});
