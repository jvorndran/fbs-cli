import { describe, expect, test } from "bun:test";
import type { Conference } from "cfbd";
import { parse } from "yaml";

import { runCli } from "../src/index";
import { createMockApi } from "./helpers/mock-api";

const rows: Conference[] = [
  { id: 3, name: "Atlantic Coast", shortName: "ACC", abbreviation: "ACC", classification: "fbs" },
  { id: 0, name: "Independent", shortName: null, abbreviation: null, classification: null },
  { id: 33, name: "Other Coast", shortName: "Other", abbreviation: "OC", classification: "fcs" },
];

async function invoke(flags: string[]) {
  let calls = 0;
  const mock = await createMockApi({ async conferences() { calls++; return rows; } });
  let stdout = "", stderr = "";
  const exitCode = await runCli(["conferences", ...flags], {
    api: mock.api, environment: {},
    io: { stdout: v => { stdout += v; }, stderr: v => { stderr += v; } },
  });
  return { exitCode, stdout, stderr, calls };
}

describe("local conference ID lookup", () => {
  for (const id of [0, 3, 33, 99]) {
    test(`matches numeric ID ${id} exactly after one query-free request`, async () => {
      const result = await invoke(["--id", String(id)]);
      expect(result.exitCode).toBe(0); expect(result.stderr).toBe("");
      expect(result.calls).toBe(1);
      const output = parse(result.stdout);
      expect(output.query).toEqual({}); expect(output.filters).toEqual({ id });
      expect(output.conferences.map((r: { id: number }) => r.id)).toEqual(id === 99 ? [] : [id]);
      expect(output.count).toBe(id === 99 ? 0 : 1);
      if (id === 0) expect(output.conferences[0]).toEqual({ id: 0, name: "Independent" });
    });
  }

  test("intersects with all discovery filters and preserves unfiltered order", async () => {
    const result = await invoke(["--id", "3", "--classification", "fbs", "--name", "coast", "--abbreviation", "acc"]);
    expect(result.exitCode).toBe(0);
    expect(parse(result.stdout).conferences[0]).toEqual({ id: 3, name: "Atlantic Coast",
      short_name: "ACC", abbreviation: "ACC", classification: "fbs" });
    expect(parse(result.stdout).count).toBe(1);
    expect(parse((await invoke(["--id", "3", "--classification", "fcs"])).stdout).count).toBe(0);
    const all = parse((await invoke([])).stdout);
    expect(all.filters).toBeUndefined();
    expect(all.conferences.map((r: { id: number }) => r.id)).toEqual([3, 0, 33]);
    expect(rows[1]!.shortName).toBeNull();
  });

  for (const id of ["-1", "1.5", "NaN", "Infinity", "9007199254740992", "", "3x"]) {
    test(`rejects invalid ID ${JSON.stringify(id)} before fetching`, async () => {
      const result = await invoke(["--id", id]);
      expect(result.exitCode).toBe(2); expect(result.stdout).toBe("");
      expect(result.calls).toBe(0); expect(parse(result.stderr).error).toBeDefined();
    });
  }

  test("help documents a local ID match without requesting", async () => {
    const result = await invoke(["--help"]);
    expect(result.stdout).toContain("--id");
    expect(result.stdout).toContain("Local filter: exact conference ID");
    expect(result.calls).toBe(0);
  });
});
