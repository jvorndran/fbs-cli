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

for (const [field, flag, key] of [
  ["preDraftRanking", "pre-draft-ranking", "pre_draft_ranking"],
  ["preDraftPositionRanking", "pre-draft-position-ranking", "pre_draft_position_ranking"],
]) {
  test(`${flag} selects inclusive ranks, preserves zero and leaves missing values unfiltered by default`, async () => {
    const rows = [{ nflAthleteId: 9, [field!]: 0 }, { nflAthleteId: 2, [field!]: 5 },
      { nflAthleteId: 7, [field!]: 10 }, { nflAthleteId: 4, [field!]: null }, { nflAthleteId: 5 }];
    for (const [bounds, ids] of [
      [[`--min-${flag}=0`, `--max-${flag}=5`], [9, 2]],
      [[`--max-${flag}=0`], [9]], [[`--min-${flag}=5`], [2, 7]],
      [[`--min-${flag}=5`, `--max-${flag}=5`], [2]], [[], [9, 2, 7, 4, 5]],
      [[`--min-${flag}=20`], []],
    ] as [string[], number[]][]) {
      const result = await invoke(["--year=2026", ...bounds], rows);
      expect(result.exitCode).toBe(0); expect(result.stderr).toBe("");
      expect(result.requests).toEqual([{ year: 2026 }]);
      const doc = parse(result.stdout);
      expect(doc.draft_picks.map((row: { nfl_athlete_id: number }) => row.nfl_athlete_id)).toEqual(ids);
      expect(doc.count).toBe(ids.length);
      if (ids.includes(9)) expect(doc.draft_picks[0][key!]).toBe(0);
      if (!bounds.length) expect(doc.filters).toBeUndefined();
    }
  });
  for (const bounds of [[`--min-${flag}=6`, `--max-${flag}=5`], [`--min-${flag}=-1`],
    [`--max-${flag}=1.5`], [`--min-${flag}=NaN`], [`--max-${flag}=Infinity`], [`--max-${flag}=`]]) {
    test(`invalid ranking ${bounds.join(" ")} fails before requests`, async () => {
      const result = await invoke(bounds);
      expect(result.exitCode).toBe(2); expect(result.stdout).toBe(""); expect(result.requests).toEqual([]);
      expect(parse(result.stderr).error).toBeDefined();
    });
  }
}

test("draft ranking bounds compose with each other, grade, pick and provider filters", async () => {
  const matching = { nflAthleteId: 1, preDraftRanking: 10, preDraftPositionRanking: 2,
    preDraftGrade: 6.125, name: "Sam Smith", round: 1, overall: 5, height: 72.125, weight: 200 };
  const rows = [matching, ...Object.entries({ preDraftRanking: 11, preDraftPositionRanking: 3,
    preDraftGrade: 6, name: "Other", round: 2, overall: 11, height: 70, weight: 190 }).map(
      ([field, value], i) => ({ ...matching, nflAthleteId: i + 2, [field]: value }))];
  const result = await invoke(["--year=2026", "--school=Example", "--team=Pro", "--position=LB", "--conference=ACC",
    "--min-pre-draft-ranking=10", "--max-pre-draft-ranking=10",
    "--min-pre-draft-position-ranking=2", "--max-pre-draft-position-ranking=2",
    "--min-pre-draft-grade=6.125", "--name=smith", "--round=1", "--max-overall=10",
    "--min-height=72.125", "--min-weight=200"], rows);
  expect(result.exitCode).toBe(0); expect(result.stderr).toBe("");
  expect(result.requests).toEqual([{ year: 2026, school: "Example", team: "Pro", position: "LB", conference: "ACC" }]);
  const doc = parse(result.stdout);
  expect(doc.count).toBe(1); expect(doc.draft_picks[0].nfl_athlete_id).toBe(1);
  expect(doc.filters.min_pre_draft_ranking).toBe(10); expect(doc.filters.max_pre_draft_ranking).toBe(10);
  expect(doc.filters.min_pre_draft_position_ranking).toBe(2); expect(doc.filters.max_pre_draft_position_ranking).toBe(2);
  const picks = createProgram().commands.find(c => c.name() === "draft")!.commands.find(c => c.name() === "picks")!;
  for (const flag of ["min-pre-draft-ranking", "max-pre-draft-ranking", "min-pre-draft-position-ranking", "max-pre-draft-position-ranking"]) {
    expect(picks.helpInformation()).toContain(`--${flag}`);
  }
});
