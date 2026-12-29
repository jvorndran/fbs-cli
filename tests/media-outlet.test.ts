import { expect, test } from "bun:test";
import { parse } from "yaml";

import { createProgram } from "../src/index";
import { transformGameMedia } from "../src/transformers/reference-endpoints";
import { invokeMedia, mediaRows } from "./helpers/media";

test("media outlet selects exact case-insensitive names after one scoped GET", async () => {
  const result = await invokeMedia(["--year", "2026", "--week", "0", "--team", "Florida State",
    "--conference", "ACC", "--season-type", "regular", "--classification", "fbs", "--outlet", " eSpN "]);
  expect(result.exitCode).toBe(0);
  expect(result.stderr).toBe("");
  expect(result.requests).toEqual([{ year: 2026, week: 0, team: "Florida State", conference: "ACC",
    seasonType: "regular", classification: "fbs" }]);
  const output = parse(result.stdout);
  expect(output.command).toBe("games media");
  expect(output.endpoint).toBe("/games/media");
  expect(output.query).toEqual({ year: 2026, week: 0, team: "Florida State", conference: "ACC",
    season_type: "regular", classification: "fbs" });
  expect(output.filters).toEqual({ outlet: "eSpN" });
  expect(output.count).toBe(2);
  expect(output.media).toEqual(transformGameMedia([mediaRows[0]!, mediaRows[2]!]));
});

test("media outlet handles literal text, no matches, missing outlets and unfiltered output", async () => {
  for (const [outlet, indices] of [["[Local].*", [3]], ["ES", []], ["FOX", []]] as const) {
    const result = await invokeMedia(["--year", "2026", "--outlet", outlet]);
    expect(result.exitCode).toBe(0);
    const output = parse(result.stdout);
    expect(output.count).toBe(indices.length);
    expect(output.media).toEqual(transformGameMedia(indices.map(index => mediaRows[index]!)));
  }
  const missing = { ...mediaRows[0]!, outlet: null } as unknown as typeof mediaRows[number];
  const result = await invokeMedia(["--year", "2026", "--outlet", "ESPN"], [missing, ...mediaRows]);
  expect(result.exitCode).toBe(0);
  expect(parse(result.stdout).count).toBe(2);
  const normal = await invokeMedia(["--year", "2026"]);
  expect(normal.exitCode).toBe(0);
  expect(parse(normal.stdout).filters).toBeUndefined();
  expect(parse(normal.stdout).media).toEqual(transformGameMedia(mediaRows));
});

test("media outlet retains provider media type scope and required year", async () => {
  const result = await invokeMedia(["--year", "2026", "--media-type", "tv", "--outlet", "ESPN"], [mediaRows[0]!]);
  expect(result.exitCode).toBe(0);
  expect(result.requests).toEqual([{ year: 2026, mediaType: "tv" }]);
  expect(parse(result.stdout).filters).toEqual({ outlet: "ESPN" });
  for (const flags of [["--year", "2026", "--outlet", " "], ["--outlet", "ESPN"]]) {
    const invalid = await invokeMedia(flags);
    expect(invalid.exitCode).toBe(2);
    expect(invalid.stdout).toBe("");
    expect(invalid.requests).toEqual([]);
    expect(parse(invalid.stderr).error.code).toBe("invalid_query");
  }
  const games = createProgram().commands.find(command => command.name() === "games")!;
  const help = games.commands.find(command => command.name() === "media")!.helpInformation();
  expect(help).toContain("--outlet");
  expect(help).toContain("Local filter: exact case-insensitive outlet name");
});
