import { expect, test } from "bun:test";
import { parse } from "yaml";
import games from "./fixtures/games.json";
import type { CfbdApi } from "../src/cfbd/api";
import { runCli } from "../src/index";

const rows = [0, 100, 1000, null].map((attendance, i) => ({
  ...games[0]!, id: i, attendance, completed: i !== 2,
}));
async function invoke(flags: string[], scoped = true) {
  const requests: unknown[] = [];
  let stdout = "", stderr = "";
  const exitCode = await runCli(["games", ...(scoped ? ["--year", "2026"] : []), ...flags], {
    api: { async games(query: unknown) { requests.push(query); return rows; } } as unknown as CfbdApi,
    environment: {}, io: { stdout: v => { stdout += v; }, stderr: v => { stderr += v; } },
  });
  return { exitCode, stdout, stderr, requests };
}

for (const [flags, ids] of [
  [["--min-attendance=100", "--max-attendance=100"], [1]],
  [["--max-attendance=0"], [0]], [["--min-attendance=100"], [1, 2]],
  [["--min-attendance=100", "--completed=true"], [1]],
  [["--min-attendance=1001"], []],
] as const) {
  test(`games reported attendance ${flags.join(" ")}`, async () => {
    const r = await invoke([...flags]);
    expect(r.exitCode).toBe(0); expect(r.stderr).toBe("");
    expect(r.requests).toEqual([{ year: 2026 }]);
    const output = parse(r.stdout);
    expect(output.games.map((row: { id: number }) => row.id)).toEqual(ids);
    expect(output.count).toBe(ids.length);
    expect(output.filters).toBeDefined();
    expect(output.games.every((row: { attendance: number }) => typeof row.attendance === "number")).toBe(true);
  });
}

for (const flags of [["--min-attendance=-1"], ["--max-attendance=1.5"],
  ["--min-attendance=9007199254740992"], ["--max-attendance=NaN"],
  ["--min-attendance=101", "--max-attendance=100"]]) {
  test(`games rejects attendance bounds ${flags.join(" ")} before fetch`, async () => {
    const r = await invoke(flags);
    expect(r.exitCode).toBe(2); expect(r.stdout).toBe(""); expect(r.requests).toEqual([]);
    expect(parse(r.stderr).error).toBeDefined();
    if (flags.length === 2) expect(parse(r.stderr).error.message).toContain("min-attendance must not exceed max-attendance");
  });
}

test("attendance retains unfiltered null rules, provider values, scope and help", async () => {
  const r = await invoke([]);
  expect(r.exitCode).toBe(0);
  const output = parse(r.stdout);
  expect(output.filters).toBeUndefined(); expect(output.count).toBe(4);
  expect(output.games[0].attendance).toBe(0); expect(output.games[3].attendance).toBeUndefined();
  expect(output.games[0].home.postgame_win_probability).toBe(games[0]!.homePostgameWinProbability);
  const bounded = parse((await invoke(["--min-attendance=0", "--max-attendance=1000"])).stdout);
  expect(bounded.filters).toEqual({ min_attendance: 0, max_attendance: 1000 });
  expect(bounded.games.map((row: { id: number }) => row.id)).toEqual([0, 1, 2]);
  const unscoped = await invoke(["--min-attendance=0"], false);
  expect(unscoped.exitCode).toBe(2); expect(unscoped.requests).toEqual([]);
  const byId = await invoke(["--id=1", "--max-attendance=0"], false);
  expect(byId.requests).toEqual([{ id: 1 }]);
  const help = await invoke(["--help"], false);
  expect(help.stdout).toContain("--min-attendance"); expect(help.stdout).toContain("--max-attendance");
  expect(help.requests).toEqual([]);
});
