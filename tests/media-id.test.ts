import { expect, test } from "bun:test";
import { parse } from "yaml";

import { createProgram } from "../src/index";
import { transformGameMedia } from "../src/transformers/reference-endpoints";
import { invokeMedia, mediaRows } from "./helpers/media";

test("media ID retains every broadcast for the exact numeric game after one scoped GET", async () => {
  const result = await invokeMedia(["--year", "2026", "--week", "0", "--team", "Florida State",
    "--season-type", "regular", "--classification", "fbs", "--id", "401"]);
  expect(result.exitCode).toBe(0);
  expect(result.stderr).toBe("");
  expect(result.requests).toEqual([{ year: 2026, week: 0, team: "Florida State", seasonType: "regular", classification: "fbs" }]);
  const output = parse(result.stdout);
  expect(output.query).toEqual({ year: 2026, week: 0, team: "Florida State", season_type: "regular", classification: "fbs" });
  expect(output.filters).toEqual({ id: 401 });
  expect(output.count).toBe(2);
  expect(output.media).toEqual(transformGameMedia([mediaRows[0]!, mediaRows[2]!]));
});

test("media ID supports zero, maximum safe ID, missing IDs and intersections with outlets", async () => {
  for (const [id, indices] of [["0", [3]], ["402", [1]], ["40", []], ["9007199254740991", []]] as const) {
    const result = await invokeMedia(["--year", "2026", "--id", id]);
    expect(result.exitCode).toBe(0);
    const output = parse(result.stdout);
    expect(output.filters).toEqual({ id: Number(id) });
    expect(output.count).toBe(indices.length);
    expect(output.media).toEqual(transformGameMedia(indices.map(index => mediaRows[index]!)));
  }
  const missing = { ...mediaRows[0]!, id: null } as unknown as typeof mediaRows[number];
  const wrongType = { ...mediaRows[0]!, id: "401" } as unknown as typeof mediaRows[number];
  const matched = await invokeMedia(["--year", "2026", "--id", "401", "--outlet", "ESPN"], [missing, wrongType, ...mediaRows]);
  expect(matched.exitCode).toBe(0);
  expect(matched.requests).toEqual([{ year: 2026 }]);
  expect(parse(matched.stdout).filters).toEqual({ outlet: "ESPN", id: 401 });
  expect(parse(matched.stdout).count).toBe(2);
  expect(parse(matched.stdout).media).toEqual(transformGameMedia([mediaRows[0]!, mediaRows[2]!]));
  const empty = await invokeMedia(["--year", "2026", "--id", "402", "--outlet", "ESPN"]);
  expect(empty.exitCode).toBe(0);
  expect(parse(empty.stdout).media).toEqual([]);
});

for (const value of ["-1", "1.5", "NaN", "Infinity", " ", "9007199254740992"]) {
  test(`media ID rejects ${value} before fetching`, async () => {
    const result = await invokeMedia(["--year", "2026", "--id", value]);
    expect(result.exitCode).toBe(2);
    expect(result.stdout).toBe("");
    expect(result.requests).toEqual([]);
    expect(parse(result.stderr).error.code).toBe("cli_parse_error");
  });
}

test("media ID keeps provider scopes and required year and documents its local behavior", async () => {
  const scoped = await invokeMedia(["--year", "2026", "--media-type", "tv", "--conference", "ACC", "--id", "401"], [mediaRows[0]!]);
  expect(scoped.exitCode).toBe(0);
  expect(scoped.requests).toEqual([{ year: 2026, mediaType: "tv", conference: "ACC" }]);
  expect(parse(scoped.stdout).query).toEqual({ year: 2026, media_type: "tv", conference: "ACC" });
  const invalid = await invokeMedia(["--id", "401"]);
  expect(invalid.exitCode).toBe(2);
  expect(invalid.stdout).toBe("");
  expect(invalid.requests).toEqual([]);
  expect(parse(invalid.stderr).error.code).toBe("invalid_query");
  const games = createProgram().commands.find(command => command.name() === "games")!;
  const help = games.commands.find(command => command.name() === "media")!.helpInformation();
  expect(help).toContain("--id");
  expect(help).toContain("Local filter: exact numeric game ID");
});

test("media validates inherited IDs before fetching and keeps leaf precedence", async () => {
  const invalid = await invokeMedia(["--year", "2026"], mediaRows, ["--id", "-1"]);
  expect(invalid.exitCode).toBe(2);
  expect(invalid.stdout).toBe("");
  expect(invalid.requests).toEqual([]);
  expect(parse(invalid.stderr).error.code).toBe("invalid_query");

  for (const [id, indices] of [["0", [3]], ["401", [0, 2]]] as const) {
    const result = await invokeMedia(["--outlet", id === "0" ? "[Local].*" : "ESPN"], mediaRows,
      ["--year", "2026", "--week", "0", "--id", id]);
    expect(result.exitCode).toBe(0);
    expect(result.requests).toEqual([{ year: 2026, week: 0 }]);
    expect(parse(result.stdout).filters.id).toBe(Number(id));
    expect(parse(result.stdout).media).toEqual(transformGameMedia(indices.map(index => mediaRows[index]!)));
  }
  const override = await invokeMedia(["--year", "2026", "--id", "401"], mediaRows, ["--id", "-1"]);
  expect(override.exitCode).toBe(0);
  expect(parse(override.stdout).count).toBe(2);
  expect(parse(override.stdout).filters.id).toBe(401);
});
