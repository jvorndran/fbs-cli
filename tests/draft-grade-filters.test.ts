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

test("pre-draft grade bounds preserve inclusive values, zero, signs, precision and missing semantics", async () => {
  const rows = [{ nflAthleteId: 1, collegeAthleteId: 0, preDraftGrade: 0 },
    { nflAthleteId: 2, preDraftGrade: 6.125 }, { nflAthleteId: 3, preDraftGrade: 7.5 },
    { nflAthleteId: 4, preDraftGrade: null }, { nflAthleteId: 5 }, { nflAthleteId: 6, preDraftGrade: -1 }];
  for (const [bounds, ids] of [
    [["--min-pre-draft-grade=0", "--max-pre-draft-grade=6.125"], [1, 2]],
    [["--max-pre-draft-grade=0"], [1, 6]], [["--min-pre-draft-grade=6.125"], [2, 3]],
    [["--min-pre-draft-grade=6.125", "--max-pre-draft-grade=6.125"], [2]],
    [[], [1, 2, 3, 4, 5, 6]], [["--min-pre-draft-grade=100"], []],
  ] as [string[], number[]][]) {
    const result = await invoke(["--year=2026", ...bounds], rows);
    expect(result.exitCode).toBe(0); expect(result.stderr).toBe("");
    expect(result.requests).toEqual([{ year: 2026 }]);
    const doc = parse(result.stdout);
    expect(doc.draft_picks.map((row: { nfl_athlete_id: number }) => row.nfl_athlete_id)).toEqual(ids);
    expect(doc.count).toBe(ids.length);
    if (ids.includes(2)) expect(doc.draft_picks.find((r: { nfl_athlete_id: number }) => r.nfl_athlete_id === 2).pre_draft_grade).toBe(6.125);
    if (ids.includes(1)) expect(doc.draft_picks[0].college_athlete_id).toBe(0);
    if (!bounds.length) expect(doc.filters).toBeUndefined();
    else expect(doc.filters).toBeDefined();
  }
});

for (const flags of [["--min-pre-draft-grade=7", "--max-pre-draft-grade=6"],
  ["--min-pre-draft-grade=NaN"], ["--max-pre-draft-grade=Infinity"], ["--min-pre-draft-grade="],
  ["--max-pre-draft-grade=oops"]]) {
  test(`invalid draft grade ${flags.join(" ")} fails before requesting data`, async () => {
    const result = await invoke(flags);
    expect(result.exitCode).toBe(2); expect(result.stdout).toBe("");
    expect(result.requests).toEqual([]); expect(parse(result.stderr).error).toBeDefined();
  });
}

test("pre-draft grade composes with provider scopes and all existing draft filters", async () => {
  const matching = { nflAthleteId: 1, name: "Sam Smith", round: 1, overall: 5,
    height: 72.125, weight: 200, preDraftGrade: 6.125 };
  const rows = [matching, { ...matching, nflAthleteId: 2, preDraftGrade: 6.124 },
    { ...matching, nflAthleteId: 3, name: "Other" }, { ...matching, nflAthleteId: 4, round: 2 },
    { ...matching, nflAthleteId: 5, overall: 11 }, { ...matching, nflAthleteId: 6, height: 72 },
    { ...matching, nflAthleteId: 7, weight: 199 }, { ...matching, nflAthleteId: 8, preDraftGrade: null }];
  const result = await invoke(["--year=2026", "--school=Example", "--team=Pro", "--position=LB", "--conference=ACC",
    "--name= smith ", "--round=1", "--min-overall=0", "--max-overall=10", "--min-height=72.125",
    "--max-height=72.125", "--min-weight=200", "--max-weight=200",
    "--min-pre-draft-grade=6.125", "--max-pre-draft-grade=6.125"], rows);
  expect(result.exitCode).toBe(0); expect(result.stderr).toBe("");
  expect(result.requests).toEqual([{ year: 2026, school: "Example", team: "Pro", position: "LB", conference: "ACC" }]);
  const doc = parse(result.stdout);
  expect(doc.count).toBe(1); expect(doc.draft_picks[0].nfl_athlete_id).toBe(1);
  expect(doc.filters).toEqual({ name: "smith", round: 1, min_overall: 0, max_overall: 10,
    min_height: 72.125, max_height: 72.125, min_weight: 200, max_weight: 200,
    min_pre_draft_grade: 6.125, max_pre_draft_grade: 6.125 });
  const picks = createProgram().commands.find(c => c.name() === "draft")!.commands.find(c => c.name() === "picks")!;
  expect(picks.helpInformation()).toContain("--min-pre-draft-grade");
  expect(picks.helpInformation()).toContain("--max-pre-draft-grade");
});
