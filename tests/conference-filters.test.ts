import { describe, expect, test } from "bun:test";
import type { Conference } from "cfbd";
import { parse } from "yaml";

import { createProgram, runCli } from "../src/index";
import { createMockApi } from "./helpers/mock-api";

const rows: Conference[] = [
  { id: 0, name: "Atlantic Coast Conference", shortName: "ACC", abbreviation: "ACC", classification: "fbs" },
  { id: 2, name: "Coastal Athletic Association", shortName: "CAA", abbreviation: "CAA", classification: "fcs" },
  { id: 3, name: "Northern Conference", shortName: "North", abbreviation: null, classification: "ii" },
  { id: 4, name: "Southern Conference", shortName: null, abbreviation: "SC", classification: "iii" },
  { id: 5, name: "Unclassified", shortName: null, abbreviation: null, classification: null },
];

async function invoke(flags: string[]) {
  const requests: unknown[][] = [];
  const mock = await createMockApi({
    async conferences(...args) { requests.push(args); return rows; },
  });
  let stdout = "", stderr = "";
  const exitCode = await runCli(["conferences", ...flags], {
    api: mock.api, environment: {},
    io: { stdout: v => { stdout += v; }, stderr: v => { stderr += v; } },
  });
  return { exitCode, stdout, stderr, requests };
}

describe("conference discovery filters", () => {
  test("combines local classification, full-name search and exact abbreviation with one query-free read", async () => {
    const result = await invoke(["--classification", "fbs", "--name", " COAST ", "--abbreviation", " acc "]);
    expect(result.exitCode).toBe(0);
    expect(result.stderr).toBe("");
    expect(result.requests).toEqual([[]]);
    const output = parse(result.stdout);
    expect(output.endpoint).toBe("/conferences");
    expect(output.query).toEqual({});
    expect(output.filters).toEqual({ name: "COAST", abbreviation: "acc", classification: "fbs" });
    expect(output.count).toBe(1);
    expect(output.conferences).toEqual([
      { id: 0, name: "Atlantic Coast Conference", short_name: "ACC", abbreviation: "ACC", classification: "fbs" },
    ]);
  });

  for (const [flags, ids] of [
    [["--name", "coast"], [0, 2]],
    [["--name", "north"], [3]],
    [["--name", "ACC"], [0]],
    [["--name", ".*"], []],
    [["--abbreviation", "A"], []],
    [["--classification", "fcs"], [2]],
    [["--classification", "ii"], [3]],
    [["--classification", "iii"], [4]],
    [["--classification", "fbs", "--abbreviation", "CAA"], []],
  ] as const) {
    test(`selects ${flags.join(" ")} and preserves provider order`, async () => {
      const result = await invoke([...flags]);
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe("");
      expect(result.requests).toEqual([[]]);
      const output = parse(result.stdout);
      expect(output.query).toEqual({});
      expect(output.count).toBe(ids.length);
      expect(output.conferences.map((row: Conference) => row.id)).toEqual([...ids]);
    });
  }

  test("omitted filters preserve all conferences and omit unavailable fields only", async () => {
    const result = await invoke([]);
    expect(result.exitCode).toBe(0);
    expect(result.requests).toEqual([[]]);
    const output = parse(result.stdout);
    expect(output.filters).toBeUndefined();
    expect(output.count).toBe(rows.length);
    expect(output.conferences.map((row: Conference) => row.id)).toEqual([0, 2, 3, 4, 5]);
    expect(output.conferences[4]).toEqual({ id: 5, name: "Unclassified" });
  });

  for (const flags of [["--name", " "], ["--abbreviation", " "], ["--classification", "FBS"], ["--classification", "naia"]]) {
    test(`rejects ${flags.join(" ")} before fetching`, async () => {
      const result = await invoke(flags);
      expect(result.exitCode).toBe(2);
      expect(result.stdout).toBe("");
      expect(result.requests).toEqual([]);
      expect(["cli_parse_error", "invalid_query"]).toContain(parse(result.stderr).error.code);
    });
  }

  test("help exposes all three local filters", async () => {
    const command = createProgram().commands.find(c => c.name() === "conferences")!;
    for (const flag of ["--classification", "--name", "--abbreviation"]) expect(command.helpInformation()).toContain(flag);
    const result = await invoke(["--help"]);
    expect(result.stdout).toContain("All filters are local");
    expect(result.requests).toEqual([]);
  });
});
