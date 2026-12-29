import { expect, test } from "bun:test";
import { parse } from "yaml";
import plays from "./fixtures/plays.json";
import type { CfbdApi } from "../src/cfbd/api";
import { runCli } from "../src/index";

const rows = [0, 1, 10, null].map((distance, i) => ({
  ...plays[0]!, id: String(i), distance, down: i === 2 ? 3 : 1,
}));
async function invoke(flags: string[], scoped = true) {
  const requests: unknown[] = [];
  let stdout = "", stderr = "";
  const exitCode = await runCli(["plays", ...(scoped ? ["--year=2026", "--week=0"] : []), ...flags], {
    api: { async plays(query: unknown) { requests.push(query); return rows; } } as unknown as CfbdApi,
    environment: {}, io: { stdout: v => { stdout += v; }, stderr: v => { stderr += v; } },
  });
  return { exitCode, stdout, stderr, requests };
}

for (const [flags, ids] of [
  [["--min-distance=1", "--max-distance=1"], ["1"]],
  [["--max-distance=0"], ["0"]], [["--min-distance=1"], ["1", "2"]],
  [["--min-distance=1", "--down=3", "--min-yards-gained=6", "--max-ppa=1"], ["2"]],
  [["--min-distance=11"], []],
] as const) {
  test(`plays reported distance ${flags.join(" ")}`, async () => {
    const r = await invoke([...flags]);
    expect(r.exitCode).toBe(0); expect(r.stderr).toBe("");
    expect(r.requests).toEqual([{ year: 2026, week: 0 }]);
    const output = parse(r.stdout);
    expect(output.plays.map((row: { id: string }) => row.id)).toEqual(ids);
    expect(output.count).toBe(ids.length); expect(output.filters).toBeDefined();
  });
}

for (const flags of [["--min-distance=-1"], ["--max-distance=1.5"],
  ["--min-distance=9007199254740992"], ["--max-distance=Infinity"],
  ["--min-distance=2", "--max-distance=1"]]) {
  test(`plays rejects distance bounds ${flags.join(" ")} before fetch`, async () => {
    const r = await invoke(flags);
    expect(r.exitCode).toBe(2); expect(r.stdout).toBe(""); expect(r.requests).toEqual([]);
    expect(parse(r.stderr).error).toBeDefined();
    if (flags.length === 2) expect(parse(r.stderr).error.message).toContain("min-distance must not exceed max-distance");
  });
}

test("distance retains provider values, unfiltered missing rows, scope and help", async () => {
  const r = await invoke([]);
  expect(r.exitCode).toBe(0);
  const output = parse(r.stdout);
  expect(output.filters).toBeUndefined(); expect(output.count).toBe(4);
  expect(output.plays[0].distance).toBe(0); expect(output.plays[3].distance).toBeUndefined();
  expect(output.plays[0].ppa).toBe(plays[0]!.ppa);
  const bounded = parse((await invoke(["--min-distance=0", "--max-distance=10"])).stdout);
  expect(bounded.filters).toEqual({ min_distance: 0, max_distance: 10 });
  expect(bounded.plays.map((row: { id: string }) => row.id)).toEqual(["0", "1", "2"]);
  const unscoped = await invoke(["--min-distance=0"], false);
  expect(unscoped.exitCode).toBe(2); expect(unscoped.requests).toEqual([]);
  const help = await invoke(["--help"], false);
  expect(help.stdout).toContain("--min-distance"); expect(help.stdout).toContain("--max-distance");
  expect(help.requests).toEqual([]);
});
