import { expect, test } from "bun:test";
import { parse } from "yaml";
import type { CfbdApi } from "../src/cfbd/api";
import { createProgram, runCli } from "../src/index";

async function invoke(flags: string[], rows: unknown[] = []) {
  const requests: unknown[] = [];
  const api = { async draftPicks(query: unknown) { requests.push(query); return rows; } } as unknown as CfbdApi;
  let stdout = "", stderr = "";
  const exitCode = await runCli(["draft", "picks", ...flags], {
    api, environment: {}, io: { stdout: value => { stdout += value; }, stderr: value => { stderr += value; } },
  });
  return { exitCode, stdout, stderr, requests };
}

for (const field of ["height", "weight"]) {
  test(`draft ${field} bounds retain inclusive endpoints, zero, precision and missing-value semantics`, async () => {
    const rows = [{ nflAthleteId: 1, collegeAthleteId: 0, [field]: 0 },
      { nflAthleteId: 2, [field]: 72.125 }, { nflAthleteId: 3, [field]: 73.5 },
      { nflAthleteId: 4, [field]: null }, { nflAthleteId: 5 }];
    for (const [bounds, ids] of [
      [[`--min-${field}=0`, `--max-${field}=72.125`], [1, 2]],
      [[`--max-${field}=0`], [1]], [[`--min-${field}=72.125`], [2, 3]],
      [[`--min-${field}=72.125`, `--max-${field}=72.125`], [2]], [[], [1, 2, 3, 4, 5]],
    ] as [string[], number[]][]) {
      const result = await invoke(["--year=2026", ...bounds], rows);
      expect(result.exitCode).toBe(0); expect(result.stderr).toBe("");
      expect(result.requests).toEqual([{ year: 2026 }]);
      const doc = parse(result.stdout);
      expect(doc.draft_picks.map((row: { nfl_athlete_id: number }) => row.nfl_athlete_id)).toEqual(ids);
      expect(doc.count).toBe(ids.length);
      if (ids.includes(2)) expect(doc.draft_picks.find((r: { nfl_athlete_id: number }) => r.nfl_athlete_id === 2)[field]).toBe(72.125);
      if (!bounds.length) expect(doc.filters).toBeUndefined();
      else expect(doc.filters).toBeDefined();
    }
  });
  for (const bounds of [[`--min-${field}=74`, `--max-${field}=72`], [`--min-${field}=-1`],
    [`--max-${field}=-0.5`], [`--min-${field}=NaN`], [`--max-${field}=Infinity`]]) {
    test(`invalid draft size bounds ${bounds.join(" ")} fail before fetching`, async () => {
      const result = await invoke(bounds);
      expect(result.exitCode).toBe(2); expect(result.stdout).toBe("");
      expect(result.requests).toEqual([]); expect(parse(result.stderr).error).toBeDefined();
    });
  }
}

test("draft size composes with name, round, overall and all provider scopes", async () => {
  const rows = [{ nflAthleteId: 1, collegeAthleteId: 0, name: "Sam Smith", round: 1, overall: 5,
    height: 72.125, weight: 200 }, { nflAthleteId: 2, name: "Other", round: 1, overall: 5, height: 74, weight: 210 },
    { nflAthleteId: 3, name: "Sam Smith", round: 2, overall: 35, height: 72.125, weight: 200 },
    { nflAthleteId: 4, name: "Sam Smith", round: 1, overall: 6, height: 72.125, weight: 199 }];
  const result = await invoke(["--year=2026", "--school=Example", "--team=Pro", "--position=LB", "--conference=ACC",
    "--name= smith ", "--round=1", "--min-overall=0", "--max-overall=10", "--min-height=72.125",
    "--max-height=72.125", "--min-weight=200", "--max-weight=200"], rows);
  expect(result.exitCode).toBe(0); expect(result.stderr).toBe("");
  expect(result.requests).toEqual([{ year: 2026, school: "Example", team: "Pro", position: "LB", conference: "ACC" }]);
  const doc = parse(result.stdout);
  expect(doc.count).toBe(1); expect(doc.draft_picks[0].college_athlete_id).toBe(0);
  expect(doc.filters).toEqual({ name: "smith", round: 1, min_overall: 0, max_overall: 10,
    min_height: 72.125, max_height: 72.125, min_weight: 200, max_weight: 200 });
  const picks = createProgram().commands.find(c => c.name() === "draft")!.commands.find(c => c.name() === "picks")!;
  for (const flag of ["min-height", "max-height", "min-weight", "max-weight"]) expect(picks.helpInformation()).toContain(`--${flag}`);
});
