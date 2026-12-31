---
name: fbs-cli
description: Query CollegeFootballData through the read-only FBS CLI. Use for CLI setup, command or filter selection, schedules, rosters, games, box scores, plays, team or player statistics, historical lines and ATS, ratings, recruiting, transfers, coaches, live data, YAML parsing, error recovery, and any team or matchup analysis. Always start team analysis with `fbs analyze team`.
---

# FBS CLI

Use `fbs` as a thin retrieval layer for all 71 GET routes in the pinned `cfbd` 5.21.0 client. `fbs analyze team` is the one explicit derived-report exception. Both surfaces return deterministic YAML.

## Start here

1. Prefer user-supplied structured data. Query CFBD only for a specific unresolved question.
2. Set `CFBD_API_KEY` in the environment or current-directory `.env`; the environment wins. Run `fbs auth` to create or update `.env`. Never ask the user to paste a key into chat.
3. Run `fbs <complete leaf path> --help` before guessing a flag. If the leaf command is unclear, read [command-index.md](references/command-index.md). Use `coaches seasons` with inclusive `--min-wins`/`--max-wins` and `--min-losses`/`--max-losses` for local record cohorts. Bounds are non-negative safe integers and must be ordered. For tenure interim status, record attribution and season-count cohorts, use `coaches tenures` with `--is-interim`, `--attribution-complete`, `--min-seasons` and `--max-seasons`; see [command-index.md](references/command-index.md).
4. Set the research `as_of` and cutoff, issue the smallest useful query, and reuse returned game, player, coach, drive, and play IDs.
5. Parse stdout only on exit `0`. Record the exact invocation and returned envelope. On failure, parse the structured stderr error and keep stdout empty.

## Choose the smallest flow

For any request that analyzes a team or matchup—including pregame, postgame, strengths, weaknesses, efficiency, or trends—start with `fbs analyze team` for every team in scope. Use raw endpoint commands only for details the report does not provide.

| Need | Start | Add only when it answers a distinct question |
|---|---|---|
| Week or slate | `fbs games --year Y --week W --season-type regular` | `calendar` only to resolve the week; `games media` for broadcast; `scoreboard` for richer current status (use `--neutral-site` and `--conference-game` with `true` or `false` for local reported context flags); add `--id ID` for an exact local game-ID match (non-negative safe integer, including zero), recorded in `filters.id` without changing provider scopes. Use `--team-id N` for exact numeric home/away team matching and `--from-date`/`--to-date` for inclusive reported start-date windows, plus `--min-period`/`--max-period` for inclusive reported-period bounds. Filter each side with `--min-home-points`/`--max-home-points` and `--min-away-points`/`--max-away-points`; see the command index. |
| One game | `fbs games --id ID` | `games teams`, `games players`, then targeted advanced box, drives, plays (local `--min-distance`/`--max-distance` bounds), or win probability. Use `games --min-attendance`/`--max-attendance` for reported attendance bounds. Use `games weather` with `--min-wind-speed`/`--max-wind-speed` for inclusive local mph bounds, and `--min-humidity`/`--max-humidity` for reported percent. Use `games weather --min-precipitation N --max-precipitation N` for reported inches. Use `games weather --min-snowfall N --max-snowfall N` for reported inches; see the command index. |
| Fresh team profile | `fbs analyze team --year Y --team "TEAM"` | Add `--before-game-id ID` for a reproducible pregame view; use raw endpoint commands only for a question the report does not answer. |
| Team matchup | Run cutoff-matched `analyze team` reports for both teams | Roster/continuity or game-level detail only when it adds a unique dimension. |
| Player | `player search` or `roster`, then reuse `player_id` | Bounded player season/success or game rows; play associations only for a stated role question. |
| Historical market | `fbs lines --game-id ID` | `teams ats` for descriptive context; obtain live price, quote time, and rules elsewhere. |
| Reproduction or audit | Rerun the recorded exact command | Compare the envelope, IDs, cutoff, preserved boundary values, and structured errors. |

Stop when another endpoint would only repeat a CFBD-derived dimension. Several FBS commands are complementary views of the same upstream games and plays, not independent corroboration.

## Protect the cutoff and semantics

- Include only games completed before the target kickoff. Record their IDs; do not trust `end-week: N-1` until the schedule proves it matches that set.
- Use week-bounded season/player endpoints for historical pregame aggregates. Reconstruct from eligible game rows when Week 0, postponements, or rescheduling break the week boundary.
- Treat team PPA, WEPA, SP/SRS/FPI, records, player usage, player season overview, and returning production as current/full-season views unless an archived snapshot establishes the historical state.
- `metrics wp pregame` supports inclusive local home-probability bounds from 0 to 1 (see the command index). `player returning` supports local returning total/passing/receiving/rushing PPA bounds (see the command index) and reports retained PPA and usage, not returning snaps; local `--min-usage`/`--max-usage` bounds select top-level returning usage shares from 0 to 1. Add `--min-passing-usage`/`--max-passing-usage` and `--min-rushing-usage`/`--max-rushing-usage` for returning splits, with the same bounds and local filtering (see the command index). `player usage` (including standard-down and passing-down usage bounds; see the command reference) reports usage shares, not snaps, routes, depth charts, or availability. It supports inclusive local `--min-usage`/`--max-usage` bounds on `usage.overall` from 0 to 1, plus `--min-pass-usage`/`--max-pass-usage` on `usage.pass` and `--min-rush-usage`/`--max-rush-usage` on `usage.rush`; see [command-index.md](references/command-index.md).
- Scope `plays stats` narrowly; CFBD caps it at 2,000 rows and the CLI does not page.
- Preserve tier, authorization, timeout, rate, and provider failures as errors. Never convert them into an empty collection.
- Treat `lines`, ATS, and scoreboard betting fields as historical read-only context. They do not establish a current executable quote, attached spread/total price, provider observation time, or settlement rules.

## Read the YAML correctly

Success is one YAML document on stdout:

```yaml
command: games
endpoint: /games
query:
  year: 2026
count: 1
games: []
```

- Verify `command`, `endpoint`, supplied `query`, `count`, and the endpoint-specific final key.
- Preserve `0`, `false`, IDs, arrays, and numeric precision. Omitted provider fields remain unknown.
- Treat `count: 0` with the correct empty final collection as a successful no-row response, not proof of numeric zero or confirmed absence.
- For every material call, retain CLI version, exact command, exit code, retrieval time, applicable cutoff, included IDs, result key, CFBD lineage, and any structured error.

### Team analysis command

Run:

```bash
fbs analyze team --year YEAR --team "TEAM"
```

This command builds a fresh, cutoff-safe report using only completed games before the effective cutoff. Use `--before-game-id ID` for a reproducible pregame view or `--as-of RFC3339` for an explicit time. Run it once for each team in a matchup.

The compact YAML output contains team and season context, the effective cutoff, scheduled and included games, record and game IDs, offense and defense-allowed efficiency, passing and rushing splits, havoc, drives, PROE, selected player workload and trends, and opponent-adjusted ranks. It may also contain `warnings` and `analysis.unavailable_metrics` when provider data is incomplete. If no completed games qualify, expect `analysis_no_completed_games` on stderr.

Failures are one `error` document on stderr with a nonzero exit. A 25,000-code-point default output cap reports `output_too_large` without stdout; narrow the command or set `FBS_MAX_OUTPUT_CHARS` to a larger non-negative safe integer (`0` disables the cap). Apply a deterministic `hint` when present; do not repeatedly retry broad queries.

## Boundaries

- Endpoint commands are read-only and consume CFBD quota. `fbs auth` is the only interactive or local-write command.
- Do not expect writes, custom pagination, caching, file export, output-format switches, model execution, or analysis beyond the explicit `analyze team` contract.
- Never run the live smoke-test suite during research.

## Load details only when needed

- [command-index.md](references/command-index.md): all 71 commands and their accepted filters.

FBS CLI is an independent community project built on CollegeFootballData and its official `cfbd` client. It is not affiliated with or endorsed by CollegeFootballData or Rad Sports Analytics.

## Local measurement filters
For average passing and rushing PPA cohorts, `ppa players games` and `ppa players season` accept inclusive `--min-pass-ppa`/`--max-pass-ppa` and `--min-rush-ppa`/`--max-rush-ppa` bounds. See [command-index.md](references/command-index.md) for missing-value and validation rules. For team and game PPA cohorts, `ppa teams` and `ppa games` support offense and defense overall bounds; `ppa players games` supports average all-play bounds. See [command-index.md](references/command-index.md). For player season PPA cohorts, `ppa players season` supports inclusive local average and total PPA bounds on the provider's all-play values; see [command-index.md](references/command-index.md). For passing-downs and standard-downs success-rate cohorts on offense and defense, `wepa team season` supports inclusive local 0-to-1 bounds; see [command-index.md](references/command-index.md). For team total success-rate and success-rate-allowed cohorts, `wepa team season` supports inclusive local bounds from 0 to 1; see [command-index.md](references/command-index.md). For defensive passing/rushing EPA cohorts, use `--min-passing-epa-allowed`/`--max-passing-epa-allowed` and `--min-rushing-epa-allowed`/`--max-rushing-epa-allowed`; see [command-index.md](references/command-index.md). For team passing/rushing EPA, use `--min-passing-epa`/`--max-passing-epa` and `--min-rushing-epa`/`--max-rushing-epa`; see [command-index.md](references/command-index.md). For team EPA and EPA allowed cohorts, use `wepa team season --min-epa N --max-epa-allowed N`; see [command-index.md](references/command-index.md) for all four inclusive total-field bounds and missing-value rules. For inclusive overall SP+ bounds (`ratings sp --min-rating N --max-rating N`) and conference SP+ bounds (`ratings sp conferences --min-rating N --max-rating N`), FPI bounds on `ratings fpi` and SRS rating cohorts with `ratings srs` or `ratings srs expanded`, see [command-index.md](references/command-index.md). Use `ratings elo --min-elo N --max-elo N` for inclusive local rating cohorts, with optional provider year/week/team/conference/season-type scopes. Bounds accept finite signed numbers and reject reversed ranges before the one request; unavailable ratings fail an active bound. Read `filters` and filtered `count`; provider query, order, and precision stay unchanged. These ratings are not a derived pregame forecast. For FPI unit efficiency cohorts, `ratings fpi` accepts inclusive local 0-to-100 bounds for overall, offense, defense and special teams; see [command-index.md](references/command-index.md). For unit cohorts, `ratings sp` also accepts inclusive finite signed `--min-offense-rating`/`--max-offense-rating` and `--min-defense-rating`/`--max-defense-rating` on the reported unit ratings. Special teams supports `--min-special-teams-rating`/`--max-special-teams-rating`; see [command-index.md](references/command-index.md).

Recruiting team points and group commit/average-star cohort bounds are documented in [command-index.md](references/command-index.md); bounds are inclusive, local, and reject reversed ranges before requesting data. For draft-pick pre-draft grade, overall/position pre-draft ranking and height/weight bounds, record win/loss bounds and roster, draft-pick, or portal name substring search, see [command-index.md](references/command-index.md). Use `roster --min-height N --max-height N` for inclusive height bounds in inches and `--min-weight N --max-weight N` for inclusive weight bounds in pounds. Values must be non-negative safe integers, and a minimum cannot exceed its maximum. These are local filters applied after the one `/roster` request; combine them with position or class-year filters. Use `roster --min-jersey N --max-jersey N` for inclusive local jersey-number ranges, intersected with exact `--jersey`; see [command-index.md](references/command-index.md). Use `roster --city CITY` for an exact, trimmed, case-insensitive hometown city match; see [command-index.md](references/command-index.md). Use `--min-class-year` and `--max-class-year` for inclusive provider class-year ranges, intersected with exact `--class-year` when supplied. Missing measurements do not match an active bound. For inclusive reported drive yardage bounds, use `drives --min-yards N --max-yards N`; use `--min-plays N --max-plays N` for reported play counts; see [command-index.md](references/command-index.md). Read the applied values from `filters`, the unchanged provider request from `query`, and the filtered record count from `count`.

Use `venues --country-code US --timezone America/New_York` for exact case-insensitive local geography filters; see [command-index.md](references/command-index.md) for matching and output rules. Use `venues --id N` for local exact numeric venue lookup. IDs accept non-negative safe integers, including zero, and intersect with other venue filters after one query-free GET. See [command-index.md](references/command-index.md) for validation and output rules. Use `venues --min-latitude N --max-latitude N --min-longitude N --max-longitude N` for local geographic boxes; see [command-index.md](references/command-index.md) for coordinate bounds. Use `venues --name TEXT` for a trimmed, case-insensitive literal venue-name substring search, optionally with the filters below. Use `venues --min-elevation` / `--max-elevation` for decimal elevation bounds; `--min-construction-year YEAR --max-construction-year YEAR` for inclusive local construction-year cohorts; see [command-index.md](references/command-index.md). Use `venues --min-capacity N --max-capacity N` for inclusive seating capacity bounds, optionally combined with city, state, dome, or grass filters. Bounds must be non-negative safe integers with minimum no greater than maximum. An active capacity filter excludes unavailable capacity but preserves a reported zero. The single `/venues` request still has no query parameters; `filters` and `count` describe the local result. `teams` and `teams fbs` accept the same capacity bounds alongside geography and conference scopes; missing locations fail an active bound, while the provider query and team order remain unchanged.

## Reference data discovery

Use `talent --year YEAR --min-talent N --max-talent N` for an inclusive cohort of provider talent composite scores, optionally with an exact case-insensitive `--team` filter. Bounds accept finite numbers and reject reversed ranges before requesting data. Only `year` enters the single `/talent` query. Local `filters` and `count` describe the result without sorting, rounding, or deriving rankings; unfiltered output is unchanged. Talent is a season-level provider view, not a historical pregame snapshot. Use `conferences --classification fbs --name TEXT --abbreviation VALUE` for local conference discovery, or `conferences --id N` for an exact numeric ID; see [command-index.md](references/command-index.md) for matching rules. Use `draft positions --name TEXT --abbreviation VALUE` for local position discovery; see [command-index.md](references/command-index.md) for matching and output rules. Use `draft teams --name TEXT --location NAME` for local NFL team discovery; name searches display name, nickname and location, while location is exact. See the command index for matching and output details.

Use `calendar --year YEAR --min-week N --max-week N` for inclusive week-number bounds, including Week 0. Bounds must be non-negative safe integers and reject reversed ranges before the one year-only `/calendar` request. Add `--season-type` for an exact local row match (`both` is literal). Results retain provider order; `filters` and `count` describe the local result. Use `--from-date`/`--to-date` for inclusive reported week-start dates (YYYY-MM-DD), without timezone conversion or overlap matching; see [command-index.md](references/command-index.md). Omit local filters for the full calendar.

Use `teams --state FL --city Tallahassee` or `teams fbs --year YEAR --state FL` to filter provider-reported venue geography locally. City/state match trimmed exact strings case-insensitively and combine with existing filters, without changing the single provider query. Missing fields fail only active geography filters; order/precision remain unchanged. Read `filters` and filtered `count`; blank values fail before requests. Venue location is not a recruiting or hometown filter. For school, mascot, abbreviation, or alias substring discovery, use `teams --name TEXT` or `teams fbs --name TEXT`; see [command-index.md](references/command-index.md).

## Recruiting player ranges

Use `recruiting players --year YEAR` or `--team TEAM` with `--min-stars`/`--max-stars`, `--min-rating`/`--max-rating`, and `--min-ranking`/`--max-ranking` to inspect a bounded cohort. Height/weight bounds are also supported; see the command index. Add `--name TEXT` for trimmed, case-insensitive literal name substring search; see [command-index.md](references/command-index.md). Blank searches fail before a request; unavailable names do not match. Bounds are inclusive; ranking means numerical national rank (100 through 500 includes ranks 100 and 500). Star and ranking values must be non-negative safe integers; ratings accept finite numbers with full precision. Reject reversed ranges before a request. These local filters never enter the CFBD query, exclude unavailable values only for the filtered fields, and preserve provider ordering. Read the applied filters in `filters` and the filtered record total in `count`.


## Transfer portal ranges

Add `--name TEXT` for combined-name substring search; see [command-index.md](references/command-index.md). Use `player portal --year YEAR` with `--min-rating`/`--max-rating` and `--min-stars`/`--max-stars` for inclusive transfer cohorts. Ratings accept finite numbers without rounding; star bounds require non-negative safe integers. Reversed ranges fail before a request. These local bounds compose with origin, destination, position, eligibility and transfer dates; only `year` enters the single `/player/portal` request. Missing ratings or stars fail only an active bound for that field, reported zero values remain usable, and provider order is preserved. Read the bounds from `filters` and the filtered total from `count`; omitting bounds preserves existing output.
