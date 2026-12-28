import type { GameMedia } from "cfbd";

import { runCli } from "../../src/index";
import { createMockApi } from "./mock-api";

export const mediaRows: GameMedia[] = [
  { id: 401, season: 2026, week: 0, seasonType: "regular", startTime: "2026-08-29T12:00:00Z",
    isStartTimeTBD: false, homeTeam: "Florida State", homeConference: "ACC", awayTeam: "Miami",
    awayConference: "ACC", mediaType: "tv", outlet: "ESPN" },
  { id: 402, season: 2026, week: 0, seasonType: "regular", startTime: "2026-08-29T15:00:00Z",
    isStartTimeTBD: false, homeTeam: "Florida", homeConference: "SEC", awayTeam: "Georgia",
    awayConference: "SEC", mediaType: "tv", outlet: "ESPN2" },
  { id: 401, season: 2026, week: 0, seasonType: "regular", startTime: "2026-08-29T12:00:00Z",
    isStartTimeTBD: false, homeTeam: "Florida State", homeConference: "ACC", awayTeam: "Miami",
    awayConference: "ACC", mediaType: "radio", outlet: "espn" },
  { id: 0, season: 2026, week: 0, seasonType: "regular", startTime: "",
    isStartTimeTBD: true, homeTeam: "A", homeConference: null, awayTeam: "B",
    awayConference: null, mediaType: "web", outlet: "[Local].*" },
];

export async function invokeMedia(flags: string[], rows = mediaRows, parentFlags: string[] = []) {
  const requests: unknown[] = [];
  const mock = await createMockApi({ async media(query) { requests.push(query); return rows; } });
  let stdout = "", stderr = "";
  const exitCode = await runCli(["games", ...parentFlags, "media", ...flags], {
    api: mock.api, environment: {},
    io: { stdout: (value) => { stdout += value; }, stderr: (value) => { stderr += value; } },
  });
  return { exitCode, stdout, stderr, requests };
}
