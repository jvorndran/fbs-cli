import { expect, test } from "bun:test";
import { parse } from "yaml";
import type { CfbdApi } from "../src/cfbd/api";
import { runCli } from "../src/index";

const rows = [{ id: 3, name: "Example Stadium", capacity: 80000, latitude: 30.123456789 },
  { id: 0, name: "Zero" }, { id: 33, name: "Other" }, { id: null, name: "Unknown" }];
async function invoke(flags: string[]) {
  const calls: unknown[][] = [];
  const api = { async venues(...args: unknown[]) { calls.push(args); return rows; } } as unknown as CfbdApi;
  let stdout = "", stderr = "";
  const exitCode = await runCli(["venues", ...flags], {
    api, environment: {}, io: { stdout: v => { stdout += v; }, stderr: v => { stderr += v; } },
  });
  return { exitCode, stdout, stderr, calls };
}
for (const id of [0, 3, 33, 99]) {
  test(`venue numeric ID ${id} uses one query-free request`, async () => {
    const r = await invoke(["--id", String(id)]);
    expect(r.exitCode).toBe(0); expect(r.stderr).toBe(""); expect(r.calls).toEqual([[]]);
    const d = parse(r.stdout);
    expect(d.query).toEqual({}); expect(d.filters).toEqual({ id });
    expect(d.venues.map((v: { id: number }) => v.id)).toEqual(id === 99 ? [] : [id]);
    expect(d.count).toBe(id === 99 ? 0 : 1);
  });
}
test("venue ID intersects existing filters without changing provider values or default order", async () => {
  const r = await invoke(["--id=3", "--name=stadium", "--min-capacity=80000", "--max-capacity=80000"]);
  expect(r.exitCode).toBe(0); expect(parse(r.stdout).venues).toEqual([rows[0]]);
  expect(parse((await invoke(["--id=3", "--min-capacity=80001"])).stdout).count).toBe(0);
  const all = parse((await invoke([])).stdout);
  expect(all.filters).toBeUndefined();
  expect(all.venues.map((v: {id?: number}) => v.id)).toEqual([3, 0, 33, undefined]);
});
for (const id of ["-1", "1.5", "NaN", "Infinity", "9007199254740992", "", "3x"]) {
  test(`invalid venue ID ${JSON.stringify(id)} fails before fetching`, async () => {
    const r = await invoke(["--id", id]);
    expect(r.exitCode).toBe(2); expect(r.stdout).toBe(""); expect(r.calls).toEqual([]);
    expect(parse(r.stderr).error).toBeDefined();
  });
}
test("venue help describes local ID matching", async () => {
  const r = await invoke(["--help"]);
  expect(r.stdout).toContain("Local filter: exact venue ID"); expect(r.calls).toEqual([]);
});
