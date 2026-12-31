# FBS CLI

[![npm version](https://img.shields.io/npm/v/%40jvorndran%2Ffbs-cli)](https://www.npmjs.com/package/@jvorndran/fbs-cli)
[![CI](https://github.com/jvorndran/fbs-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/jvorndran/fbs-cli/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22.12-43853d)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

`fbs` is an unofficial, read-only command-line interface for the [CollegeFootballData](https://collegefootballdata.com/) API. It exposes all 71 GET routes from the pinned official `cfbd` 5.21.0 TypeScript client as predictable commands, plus one intentional cutoff-safe team analysis report, and returns deterministic YAML for terminals, scripts, and agent workflows.

```bash
$ fbs games --year 2024 --week 1 --team "Florida State"
command: games
endpoint: /games
query:
  year: 2024
  week: 1
  team: Florida State
count: 1
games:
  - season: 2024
    week: 1
    status: completed
    matchup: Boston College at Florida State
```

The response above is abridged. The real command preserves provider IDs, timestamps, scores, nested details, and numeric precision.

Why use it:

- Endpoint-shaped commands and provider terminology for all 71 routes, with `analyze team` as the single explicit derived-analysis exception.
- Read-only access to schedules, teams, players, plays, metrics, recruiting, ratings, draft history, historical lines, and every other CFBD GET route.
- One YAML document on stdout for success and one machine-actionable YAML error on stderr for failure.
- No database, cache, pagination layer, file export, model execution, or decorative terminal UI; analysis is rebuilt from fresh CFBD responses on every invocation.

## Quick start

You need [Node.js](https://nodejs.org/) >=22.12.0 and a [free CFBD API key](https://collegefootballdata.com/key).

### 1. Install the CLI

```bash
npm install --global @jvorndran/fbs-cli
```

This adds the `fbs` command on Windows, macOS, and Linux.

### 2. Configure your API key

Run the local credential setup from the directory where you will use `fbs`:

```bash
fbs auth
```

When run interactively, `fbs auth` first explains the validation and save steps, then asks for your CollegeFootballData API key at a masked prompt. It makes one authenticated `GET /info` request to verify the key, then writes `CFBD_API_KEY` to `.env` in the current directory. It preserves other entries and replaces an existing key instead of adding a duplicate. If validation fails, `.env` is not changed.

For manual or ephemeral setup, set `CFBD_API_KEY` in the shell environment or create this project-local file yourself:

```env
CFBD_API_KEY=your_key_here
```

### 3. Run a command

```bash
fbs --help
fbs games --year 2026 --team "Florida State"
fbs analyze team --year 2026 --team "Florida State"
```

Quote team and player names that contain spaces. Use `fbs <command path> --help` to see the flags accepted by any command.

### Run without installing

For occasional interactive use, `npx` can infer the package's `fbs` executable:

```bash
npx --yes @jvorndran/fbs-cli@latest --help
npx --yes @jvorndran/fbs-cli@latest auth
npx --yes @jvorndran/fbs-cli@latest games --year 2026 --team "Florida State"
```

`npx` itself may print installation notices on stderr before `fbs` starts. Install the package first when a script or agent requires the CLI's strict stdout/stderr contract.

## API key setup

`fbs` checks `CFBD_API_KEY` already set in your shell first, then `.env` in the current directory. `fbs auth` validates the entered key with one `/info` request before creating or updating that local `.env` file. The request consumes one CFBD API call. The CLI does not use a global credential folder or operating-system-specific storage. Request a key at [collegefootballdata.com/key](https://collegefootballdata.com/key).

Run `fbs auth` from each directory where you want a separate `.env`, or create the file manually. Manual setup skips the immediate validation request; the next data command will report any authentication problem. Because `.env` contains the key as plaintext, add it to `.gitignore` and never commit it or paste the key into commands, issues, logs, or agent prompts.

An API command without a key fails before making a request:

```yaml
error:
  code: missing_api_key
  message: CFBD_API_KEY is required.
  hint: Set CFBD_API_KEY or run fbs auth to create .env in the current directory.
```

Successful `auth` output reports which credential source will actually win on the next endpoint command:

```yaml
command: auth
status: saved
env_file: /project/.env
active_source: env_file
```

If `CFBD_API_KEY` is already nonblank in the process environment, `active_source` is `environment` and the result warns that the environment still takes precedence over the newly saved `.env`. Unset or replace that environment value when the saved key should become active.

Credential failures identify the corrective source: `invalid_api_key` tells you whether to replace the environment value or rerun `fbs auth` for `.env`; `env_file_read_failed` points to permissions; `env_file_invalid` points to syntax; and `unsafe_env_file` rejects a symlink or non-regular `.env` file.

## Agent use

The versioned agent guide at [`skills/fbs-cli/SKILL.md`](skills/fbs-cli/SKILL.md) covers command selection, multi-endpoint research flows, YAML parsing, deterministic error recovery, credential safety, and the CLI's read-only boundaries. It is included in the npm package so an installed artifact and its guide stay on the same release.

Installing the npm package does not automatically activate the guide in an agent host. Link or install that file using the host's normal skill mechanism. Never put a CFBD key in an agent prompt; configure it through the environment or the local masked `fbs auth` flow.

## Stability

Version 1 follows semantic versioning. Command paths, documented flags, result keys, structured envelopes, exit behavior, credential precedence, and the read-only side-effect boundary are public compatibility contracts. Minor releases may add provider routes, optional flags, accepted enum values, fields, or hints. See the complete [v1 compatibility policy](https://github.com/jvorndran/fbs-cli/blob/main/docs/compatibility.md).

## Command reference

The tables below list every executable endpoint command. All shown flags are accepted; flags are optional unless the rule says otherwise. Quote multiword values. Run `fbs <command path> --help` for descriptions, enum choices, and examples from the executable itself.

### Team analysis

`fbs analyze team --year <number> --team <name>` builds a fresh team report from completed games before a cutoff. Use `--as-of <RFC3339>` for an explicit time or `--before-game-id <id>` for a pregame report; the flags are mutually exclusive. It also accepts `--season-type` (default `both`) and `--classification` (default `fbs`).

The YAML output contains:

- Team, season, effective cutoff, scheduled and included game counts, record, and included game IDs.
- Offense and defense-allowed efficiency with passing, rushing, havoc, drive, and PROE metrics.
- Selected player workload, shares, recent changes, and opponent-adjusted team ranks.
- Optional warnings and `analysis.unavailable_metrics` when provider data is incomplete.

Only provider-completed games before the cutoff are analyzed; future and incomplete games are excluded. If no games qualify, the command returns the structured `analysis_no_completed_games` error on stderr.

### Teams, account, and reference data

| Command | Endpoint -> result key | Accepted flags | Required rule |
|---|---|---|---|
| `fbs info` | `/info` -> `info` | None | No filters. |
| `fbs info usage` | `/info/usage` -> `usage` | `--api`, `--days`, `--limit` | Optional; `days` is 1-31 and `limit` is 1-50. |
| `fbs conferences` | `/conferences` -> `conferences` | `--id`, `--classification`, `--name`, `--abbreviation` | Optional local conference discovery filters. |
| `fbs talent` | `/talent` -> `talent` | `--year`, `--team`, `--min-talent`, `--max-talent` | Require `--year`; team and inclusive talent bounds filter locally. |
| `fbs venues` | `/venues` -> `venues` | `--min-latitude`, `--max-latitude`, `--min-longitude`, `--max-longitude`, `--id`, `--name`, `--city`, `--state`, `--country-code`, `--timezone`, `--dome`, `--grass`, `--min-elevation`, `--max-elevation`, `--min-construction-year`, `--max-construction-year`, `--min-capacity`, `--max-capacity` | Optional local filters; inclusive seating capacity bounds. |
| `fbs records` | `/records` -> `records` | `--year`, `--team`, `--conference`, `--min-wins`, `--max-wins`, `--min-losses`, `--max-losses` | Require `--year` or `--team`. |
| `fbs calendar` | `/calendar` -> `calendar` | `--year`, `--season-type`, `--min-week`, `--max-week`, `--from-date`, `--to-date` | Require `--year`; inclusive local week bounds and exact season-type matching. |
| `fbs scoreboard` | `/scoreboard` -> `scoreboard` | `--from-date`, `--to-date`, `--conference`, `--classification`, `--id`, `--team-id`, `--team`, `--status`, `--venue`, `--neutral-site`, `--conference-game`, `--min-period`, `--max-period`, `--min-home-points`, `--max-home-points`, `--min-away-points`, `--max-away-points` | Optional; may require an eligible CFBD tier and includes embedded betting fields when supplied by CFBD. |
| `fbs teams` | `/teams` -> `teams` | `--conference`, `--year`, `--name`, `--classification`, `--city`, `--state`, `--min-capacity`, `--max-capacity` | Optional; local venue geography and inclusive capacity bounds. |
| `fbs teams fbs` | `/teams/fbs` -> `teams` | `--year`, `--name`, `--conference`, `--city`, `--state`, `--min-capacity`, `--max-capacity` | Optional; local venue geography and inclusive capacity bounds. |
| `fbs teams matchup` | `/teams/matchup` -> `matchup` | `--team1`, `--team2`, `--min-year`, `--max-year` | Require both teams; `min-year <= max-year`. |
| `fbs teams ats` | `/teams/ats` -> `team_ats` | `--year`, `--team`, `--conference`, `--min-games`, `--max-games`, `--min-avg-cover-margin`, `--max-avg-cover-margin` | Require `--year`; returns historical ATS records with optional local cohorts. |
| `fbs roster` | `/roster` -> `players` | `--year`, `--team`, `--classification`, `--name`, `--position`, `--city`, `--state`, `--country`, `--jersey`, `--min-jersey`, `--max-jersey`, `--class-year`, `--min-class-year`, `--max-class-year`, `--min-height`, `--max-height`, `--min-weight`, `--max-weight` | Optional. |

### Games, box scores, and live data

| Command | Endpoint -> result key | Accepted flags | Required rule |
|---|---|---|---|
| `fbs games` | `/games` -> `games` | `--id`, `--year`, `--week`, `--team`, `--home`, `--away`, `--conference`, `--season-type`, `--classification`, `--competition`, `--round`, `--completed`, `--neutral-site`, `--conference-game`, `--venue`, `--min-attendance`, `--max-attendance` | Require `--id` or `--year`; `--round` requires `--competition cfp`. |
| `fbs games teams` | `/games/teams` -> `games` | `--id`, `--year`, `--week`, `--team`, `--conference`, `--season-type`, `--classification` | Require `--id`, or `--year` plus one of `--week`, `--team`, `--conference`. |
| `fbs games players` | `/games/players` -> `player_stats` | `--id`, `--year`, `--week`, `--team`, `--conference`, `--category`, `--season-type`, `--classification` | Same ID-or-scoped-year rule as `games teams`. |
| `fbs games weather` | `/games/weather` -> `weather` | `--game-id`, `--year`, `--week`, `--team`, `--conference`, `--season-type`, `--classification`, `--indoors`, `--weather-condition`, `--min-temperature`, `--max-temperature`, `--min-wind-speed`, `--max-wind-speed`, `--min-snowfall`, `--max-snowfall`, `--min-precipitation`, `--max-precipitation`, `--min-humidity`, `--max-humidity` | Require `--game-id` or `--year`; may require an eligible tier. |
| `fbs games media` | `/games/media` -> `media` | `--year`, `--week`, `--team`, `--conference`, `--media-type`, `--season-type`, `--classification` | Require `--year`. |
| `fbs lines` | `/lines` -> `lines` | `--game-id`, `--year`, `--week`, `--season-type`, `--team`, `--home`, `--away`, `--conference`, `--provider` | Require `--game-id` or `--year`; returns historical provider lines. |
| `fbs game box advanced` | `/game/box/advanced` -> `box_score` | `--id`, `--team`, `--player`, `--position` | Require `--id`; may require an eligible tier. |
| `fbs live plays` | `/live/plays` -> `live_game` | `--game-id`, `--team`, `--period`, `--play-type`, `--scoring`, `--success`, `--rush-pass`, `--garbage-time` | Require `--game-id`; may require an eligible tier. |

### Drives and plays

| Command | Endpoint -> result key | Accepted flags | Required rule |
|---|---|---|---|
| `fbs drives` | `/drives` -> `drives` | `--year`, `--week`, `--team`, `--offense`, `--defense`, `--conference`, `--offense-conference`, `--defense-conference`, `--season-type`, `--classification`, `--result`, `--scoring`, `--min-yards`, `--max-yards`, `--min-plays`, `--max-plays` | Require `--year`. |
| `fbs plays` | `/plays` -> `plays` | `--year`, `--week`, `--team`, `--offense`, `--defense`, `--conference`, `--offense-conference`, `--defense-conference`, `--play-type`, `--season-type`, `--classification`, `--period`, `--down`, `--scoring`, `--min-yards-gained`, `--max-yards-gained`, `--min-ppa`, `--max-ppa`, `--min-distance`, `--max-distance` | Require both `--year` and `--week`. |
| `fbs plays stats` | `/plays/stats` -> `play_stats` | `--game-id`, `--athlete-id`, `--stat-type-id`, `--year`, `--week`, `--team`, `--conference`, `--season-type`, `--period`, `--down` | Optional; CFBD caps the response at 2,000 rows and the CLI does not page. |
| `fbs plays stats types` | `/plays/stats/types` -> `play_stat_types` | None | No filters. |
| `fbs plays types` | `/plays/types` -> `play_types` | None | No filters. |

### Team and player statistics

| Command | Endpoint -> result key | Accepted flags | Required rule |
|---|---|---|---|
| `fbs stats game advanced` | `/stats/game/advanced` -> `advanced_game_stats` | `--year`, `--team`, `--week`, `--opponent`, `--season-type`, `--exclude-garbage-time`, `--game-id` | Require `--year` or `--team`. |
| `fbs stats game havoc` | `/stats/game/havoc` -> `game_havoc_stats` | `--year`, `--week`, `--team`, `--opponent`, `--season-type`, `--game-id` | Require `--year` or `--team`. |
| `fbs stats season` | `/stats/season` -> `team_stats` | `--year`, `--team`, `--conference`, `--start-week`, `--end-week`, `--classification` | Require `--year` or `--team`; `start-week <= end-week`. |
| `fbs stats season advanced` | `/stats/season/advanced` -> `advanced_season_stats` | `--year`, `--team`, `--start-week`, `--end-week`, `--classification`, `--exclude-garbage-time` | Require `--year` or `--team`; `start-week <= end-week`. |
| `fbs stats player season` | `/stats/player/season` -> `player_season_stats` | `--year`, `--team`, `--conference`, `--start-week`, `--end-week`, `--category`, `--season-type`, `--player`, `--stat-type` | Require `--year`; `start-week <= end-week`. |
| `fbs stats player success` | `/stats/player/success` -> `player_success_rates` | `--year`, `--player-id`, `--team`, `--conference`, `--start-week`, `--end-week`, `--threshold`, `--season-type`, `--exclude-garbage-time`, `--player` | Require `--year` or `--player-id`; `start-week <= end-week`. |
| `fbs stats player success game` | `/stats/player/success/game` -> `player_game_success_rates` | `--year`, `--week`, `--player-id`, `--team`, `--conference`, `--threshold`, `--season-type`, `--exclude-garbage-time`, `--player` | Require `--year` plus one of `--week`, `--team`, `--player-id`. |
| `fbs stats categories` | `/stats/categories` -> `categories` | None | No filters. |
| `fbs player usage` | `/player/usage` -> `player_usage` | `--year`, `--team`, `--conference`, `--player-id`, `--position`, `--exclude-garbage-time`, `--min-usage`, `--max-usage`, `--min-pass-usage`, `--max-pass-usage`, `--min-rush-usage`, `--max-rush-usage`, `--min-standard-downs-usage`, `--max-standard-downs-usage`, `--min-passing-downs-usage`, `--max-passing-downs-usage` | Require `--year`. |
| `fbs player search` | `/player/search` -> `players` | `--search-term`, `--year`, `--team`, `--position` | Require `--search-term`. |
| `fbs player season overview` | `/player/season/overview` -> `player_season_overview` | `--year`, `--player-id` | Require both flags. |
| `fbs player returning` | `/player/returning` -> `returning_production` | `--year`, `--team`, `--conference`, `--min-usage`, `--max-usage`, `--min-passing-usage`, `--max-passing-usage`, `--min-rushing-usage`, `--max-rushing-usage`, `--min-total-ppa`, `--max-total-ppa`, `--min-total-passing-ppa`, `--max-total-passing-ppa`, `--min-total-receiving-ppa`, `--max-total-receiving-ppa`, `--min-total-rushing-ppa`, `--max-total-rushing-ppa` | Require `--year` or `--team`. |
| `fbs player portal` | `/player/portal` -> `transfers` | `--year`, `--name`, `--origin`, `--destination`, `--position`, `--eligibility`, `--min-rating`, `--max-rating`, `--min-stars`, `--max-stars`, `--from-date`, `--to-date` | Require `--year`. |

Use `fbs player portal --year 2026 --name "smith"` to search combined first and last names by a trimmed, case-insensitive literal substring. It composes with all existing local filters and keeps the year-only provider query, original name fields, order, and precision. Blank searches fail before a request; unavailable names do not match. Read the search from `filters.name` and the filtered total from `count`.

Use `player portal --year YEAR` with `--min-rating`/`--max-rating` and `--min-stars`/`--max-stars` for inclusive transfer cohorts. Ratings accept finite numbers without rounding; star bounds require non-negative safe integers. Reversed ranges fail before a request. These local bounds compose with origin, destination, position, eligibility and transfer dates; only `year` enters the single `/player/portal` request. Missing ratings or stars fail only an active bound for that field, reported zero values remain usable, and provider order is preserved. Read the bounds from `filters` and the filtered total from `count`; omitting bounds preserves existing output.


### PPA and probability metrics

| Command | Endpoint -> result key | Accepted flags | Required rule |
|---|---|---|---|
| `fbs ppa predicted` | `/ppa/predicted` -> `predicted_points` | `--down`, `--distance` | Require both; down is 1-4 and distance is nonnegative. |
| `fbs ppa teams` | `/ppa/teams` -> `team_ppa` | `--year`, `--team`, `--conference`, `--classification`, `--exclude-garbage-time`, `--min-offense-ppa`, `--max-offense-ppa`, `--min-defense-ppa`, `--max-defense-ppa` | Require `--year` or `--team`. |
| `fbs ppa games` | `/ppa/games` -> `game_ppa` | `--year`, `--week`, `--team`, `--conference`, `--season-type`, `--classification`, `--exclude-garbage-time`, `--game-id`, `--opponent`, `--min-offense-ppa`, `--max-offense-ppa`, `--min-defense-ppa`, `--max-defense-ppa` | Require `--year`. |
| `fbs ppa players games` | `/ppa/players/games` -> `player_game_ppa` | `--year`, `--week`, `--team`, `--position`, `--player-id`, `--threshold`, `--season-type`, `--exclude-garbage-time`, `--game-id`, `--player`, `--opponent`, `--min-pass-ppa`, `--max-pass-ppa`, `--min-rush-ppa`, `--max-rush-ppa`, `--min-average-ppa`, `--max-average-ppa` | Require `--year` plus `--week` or `--team`. |
| `fbs ppa players season` | `/ppa/players/season` -> `player_season_ppa` | `--year`, `--team`, `--conference`, `--position`, `--player-id`, `--threshold`, `--exclude-garbage-time`, `--player`, `--min-pass-ppa`, `--max-pass-ppa`, `--min-rush-ppa`, `--max-rush-ppa`, `--min-average-ppa`, `--max-average-ppa`, `--min-total-ppa`, `--max-total-ppa` | Require `--year` or `--player-id`. |
| `fbs metrics wp` | `/metrics/wp` -> `win_probability` | `--game-id`, `--period` | Require `--game-id`. |
| `fbs metrics wp pregame` | `/metrics/wp/pregame` -> `pregame_win_probabilities` | `--year`, `--week`, `--team`, `--season-type`, `--home`, `--away`, `--min-home-win-probability`, `--max-home-win-probability` | Optional. |
| `fbs metrics fg ep` | `/metrics/fg/ep` -> `field_goal_expected_points` | None | No filters. |

### Opponent-adjusted metrics

| Command | Endpoint -> result key | Accepted flags | Required rule |
|---|---|---|---|
| `fbs wepa team season` | `/wepa/team/season` -> `team_metrics` | `--year`, `--team`, `--conference`, `--min-epa`, `--max-epa`, `--min-epa-allowed`, `--max-epa-allowed`, `--min-passing-epa`, `--max-passing-epa`, `--min-rushing-epa`, `--max-rushing-epa`, `--min-passing-epa-allowed`, `--max-passing-epa-allowed`, `--min-rushing-epa-allowed`, `--max-rushing-epa-allowed`, `--min-passing-downs-success-rate`, `--max-passing-downs-success-rate`, `--min-standard-downs-success-rate`, `--max-standard-downs-success-rate`, `--min-passing-downs-success-rate-allowed`, `--max-passing-downs-success-rate-allowed`, `--min-standard-downs-success-rate-allowed`, `--max-standard-downs-success-rate-allowed`, `--min-success-rate`, `--max-success-rate`, `--min-success-rate-allowed`, `--max-success-rate-allowed` | Optional; inclusive local total EPA and success-rate bounds for offense and defense. |
| `fbs wepa players passing` | `/wepa/players/passing` -> `player_metrics` | `--year`, `--team`, `--conference`, `--position`, `--player`, `--min-plays`, `--min-wepa`, `--max-wepa` | Optional. |
| `fbs wepa players rushing` | `/wepa/players/rushing` -> `player_metrics` | `--year`, `--team`, `--conference`, `--position`, `--player`, `--min-plays`, `--min-wepa`, `--max-wepa` | Optional. |
| `fbs wepa players kicking` | `/wepa/players/kicking` -> `kicker_ratings` | `--year`, `--team`, `--conference`, `--player`, `--min-attempts`, `--min-paar`, `--max-paar` | Optional. |

### Recruiting, ratings, and rankings

| Command | Endpoint -> result key | Accepted flags | Required rule |
|---|---|---|---|
| `fbs recruiting players` | `/recruiting/players` -> `recruits` | `--year`, `--team`, `--classification`, `--position`, `--state`, `--name`, `--min-stars`, `--max-stars`, `--min-rating`, `--max-rating`, `--min-ranking`, `--max-ranking`, `--min-height`, `--max-height`, `--min-weight`, `--max-weight` | Require `--year` or `--team`. |
| `fbs recruiting teams` | `/recruiting/teams` -> `team_rankings` | `--year`, `--team`, `--max-rank`, `--min-points`, `--max-points` | Optional. |
| `fbs recruiting groups` | `/recruiting/groups` -> `recruiting_groups` | `--conference`, `--start-year`, `--end-year`, `--recruit-type`, `--team`, `--position-group`, `--min-commits`, `--max-commits`, `--min-average-stars`, `--max-average-stars` | Optional; `start-year <= end-year`. |
| `fbs ratings sp` | `/ratings/sp` -> `sp_ratings` | `--year`, `--team`, `--min-rating`, `--max-rating`, `--min-offense-rating`, `--max-offense-rating`, `--min-defense-rating`, `--max-defense-rating`, `--min-special-teams-rating`, `--max-special-teams-rating` | Require `--year` or `--team`; rating bounds are local. |
| `fbs ratings sp conferences` | `/ratings/sp/conferences` -> `conference_sp_ratings` | `--year`, `--conference`, `--classification`, `--min-rating`, `--max-rating` | Optional. |
| `fbs ratings srs` | `/ratings/srs` -> `srs_ratings` | `--year`, `--team`, `--conference`, `--min-rating`, `--max-rating` | Require `--year` or `--team`; inclusive local SRS rating bounds. |
| `fbs ratings srs expanded` | `/ratings/srs/expanded` -> `expanded_srs_ratings` | `--year`, `--team`, `--conference`, `--min-rating`, `--max-rating`, `--classification` | Require `--year` or `--team`; inclusive local SRS rating bounds. |
| `fbs ratings elo` | `/ratings/elo` -> `elo_ratings` | `--year`, `--week`, `--team`, `--conference`, `--season-type`, `--min-elo`, `--max-elo` | Optional; inclusive local Elo bounds. |
| `fbs ratings fpi` | `/ratings/fpi` -> `fpi_ratings` | `--year`, `--team`, `--conference`, `--min-fpi`, `--max-fpi`, `--min-overall-efficiency`, `--max-overall-efficiency`, `--min-offense-efficiency`, `--max-offense-efficiency`, `--min-defense-efficiency`, `--max-defense-efficiency`, `--min-special-teams-efficiency`, `--max-special-teams-efficiency` | Require `--year` or `--team`; inclusive local FPI bounds. |
| `fbs rankings` | `/rankings` -> `rankings` | `--year`, `--week`, `--poll`, `--season-type`, `--latest`, `--final` | Require `--year`. |

Use `recruiting teams --min-points N --max-points N` for inclusive provider recruiting-points cohorts, optionally combined with `--max-rank` and year/team scopes. Bounds accept finite numbers and reject reversed ranges before requesting data. They filter locally without sorting, rounding, or changing the provider query; missing points fail an active bound, and zero is preserved. Read `filters` and the filtered `count`.

Recruiting group cohorts support inclusive `--min-commits`/`--max-commits` and `--min-average-stars`/`--max-average-stars`. Commit bounds require non-negative safe integers; average-star bounds accept finite numbers. Reversed ranges fail before the single provider request. These local bounds combine with position-group and provider scopes, exclude unavailable values only for active bounds, and preserve provider order and precision. Read applied values from `filters` and the filtered total from `count`.

For `fbs ratings sp`, supplying both `--year` and `--team` makes one full-year provider request and filters that response locally. This preserves CFBD's national overall, offense, and defense ranking fields instead of the rank-within-filter values returned by a team-filtered request. The YAML `query` still records both user-supplied filters, and `count` reflects the locally filtered result. A team-only query is forwarded unchanged because there is no bounded season comparison set.

### Playoffs, draft, and coaches

| Command | Endpoint -> result key | Accepted flags | Required rule |
|---|---|---|---|
| `fbs playoffs cfp` | `/playoffs/cfp` -> `playoff` | `--year` | Require `--year`. |
| `fbs playoffs cfp participants` | `/playoffs/cfp/participants` -> `participants` | `--year` | Require `--year`. |
| `fbs playoffs cfp games` | `/playoffs/cfp/games` -> `games` | `--year`, `--round` | Require `--year`. |
| `fbs draft teams` | `/draft/teams` -> `draft_teams` | `--name`, `--location` | Optional local filters; no provider query. |
| `fbs draft positions` | `/draft/positions` -> `draft_positions` | `--name`, `--abbreviation` | Optional local filters; no provider query. |
| `fbs draft picks` | `/draft/picks` -> `draft_picks` | `--name`, `--year`, `--team`, `--school`, `--conference`, `--position`, `--round`, `--min-overall`, `--max-overall`, `--min-height`, `--max-height`, `--min-weight`, `--max-weight`, `--min-pre-draft-grade`, `--max-pre-draft-grade`, `--min-pre-draft-ranking`, `--max-pre-draft-ranking`, `--min-pre-draft-position-ranking`, `--max-pre-draft-position-ranking` | Optional. |
| `fbs coaches` | `/coaches` -> `coaches` | `--first-name`, `--last-name`, `--min-year`, `--max-year`, `--team`, `--year` | Optional; `min-year <= max-year`. |
| `fbs coaches profile` | `/coaches/profile` -> `coach_profile` | `--coach-id` | Require `--coach-id`. |
| `fbs coaches seasons` | `/coaches/seasons` -> `coach_seasons` | `--coach-id`, `--min-year`, `--max-year`, `--team`, `--year`, `--min-wins`, `--max-wins`, `--min-losses`, `--max-losses` | Optional; ordered year and local record ranges. |
| `fbs coaches tenures` | `/coaches/tenures` -> `coach_tenures` | `--active`, `--coach-id`, `--team`, `--year`, `--is-interim`, `--attribution-complete`, `--min-seasons`, `--max-seasons` | Optional; booleans accept `true` or `false`; local season bounds must be ordered. |

Use `fbs coaches tenures --is-interim false --attribution-complete true --min-seasons 3` to select non-interim tenures with complete provider record attribution and at least three reported seasons. These four local filters compose with `--active`, `--coach-id`, `--team`, and `--year` after one `/coaches/tenures` read. `--min-seasons` and `--max-seasons` are inclusive non-negative safe integers; reversed bounds fail before a request. Season counts come from CFBD's `seasons` field. Missing values fail only an active filter on that field, and `false` and zero remain valid. `filters` and `count` describe the selected rows; `query` contains only provider filters. IDs, order, records, and numerical precision are preserved.

### Enum values and flag mapping

- `--season-type`: `regular`, `postseason`, `both`, `allstar`, `spring_regular`, `spring_postseason`
- Division `--classification`: `fbs`, `fcs`, `ii`, `iii`
- Recruiting `--classification` and `--recruit-type`: `JUCO`, `PrepSchool`, `HighSchool`
- `--media-type`: `tv`, `radio`, `web`, `ppv`, `mobile`
- `--competition`: `cfp`
- `--round`: `first_round`, `quarterfinal`, `semifinal`, `championship`
- `--poll`: `cfp`
- `--api`: `all`, `cfb`, `cbb`

Kebab-case provider flags map directly to the corresponding CFBD camelCase query fields, such as `--game-id` -> `gameId`, `--player-id` -> `playerId`, `--season-type` -> `seasonType`, and `--exclude-garbage-time` -> `excludeGarbageTime`. Do not invent aliases.

### Local filters and output budget

Use `wepa team season --year 2026 --max-passing-epa-allowed 0 --max-rushing-epa-allowed 0` to select teams by reported `epa_allowed.passing` and `epa_allowed.rushing`. Each split accepts inclusive finite signed `--min-`/`--max-` bounds. They combine with offensive splits, total EPA, success-rate bounds and provider scopes after one unchanged request. Missing split values fail only active bounds for that field. Reversed ranges fail before a request; provider order, IDs, zero and precision are preserved. Applied bounds appear in `filters`.

Use `wepa team season --year 2026 --min-passing-epa 0 --max-rushing-epa 0` to select teams by reported `epa.passing` and `epa.rushing`. Each split accepts inclusive finite signed `--min-`/`--max-` bounds. They combine with total EPA, success-rate bounds and provider scopes after the single unchanged request. Missing split values fail only active bounds for that field. Reversed ranges fail before a request; order, IDs, zero and full precision are preserved. Read applied bounds in `filters` and the match total in `count`.

Use `wepa team season --year 2026 --min-epa 0 --max-epa-allowed 0` to select teams by reported total EPA and total EPA allowed. The inclusive `--min-epa`/`--max-epa` bounds apply to `epa.total`; `--min-epa-allowed`/`--max-epa-allowed` apply to `epa_allowed.total`. Bounds accept finite signed numbers and reject reversed ranges before requesting data. They combine locally after the single year/team/conference query. Missing totals fail only an active bound for that field. Results preserve provider order and precision; `filters` records the bounds and `count` reports matches. These are full-season provider metrics; the CLI does not derive a net rating or pregame forecast.

For `wepa players passing` and `wepa players rushing`, use `--min-wepa` or `--max-wepa` to filter the reported weighted EPA. Bounds are inclusive and accept finite signed numbers. They compose with the player and play-count filters. Missing WEPA values are excluded when either bound is active.

For `wepa players kicking`, use `--min-paar` or `--max-paar` to filter the reported PAAR. Bounds are inclusive and accept finite signed numbers. They compose with `--player` and `--min-attempts`. Missing PAAR values are excluded when either bound is active.

Use `fbs ratings elo --year 2026 --min-elo 1500 --max-elo 1800` to select an inclusive cohort of reported Elo ratings. Bounds accept finite numbers, including zero and negative values, and reject reversed ranges before requesting data. They compose with year, week, team, conference, and season type without entering the single provider query. Missing Elo ratings fail an active bound. Results retain provider order and precision; `filters` records the bounds and `count` describes the filtered cohort. These are provider-reported ratings, not a derived pregame forecast.

Use `teams ats --year 2025 --min-games 10 --min-avg-cover-margin 0` to inspect historical ATS cohorts. `--min-games`/`--max-games` bound the provider's reported `games` using non-negative safe integers; `--min-avg-cover-margin`/`--max-avg-cover-margin` accept finite numbers, including negative values. Bounds are inclusive, each minimum must not exceed its maximum, and unavailable values fail only an active bound. The single provider request still contains only year/team/conference. Record values, precision, and order remain unchanged; `filters` records local bounds and `count` reflects matches. These full-season summaries do not establish an earlier cutoff or a betting edge.

Use `teams fbs --year 2026 --min-capacity 50000 --max-capacity 90000` to inspect teams by their venue's seating capacity. Both `teams` and `teams fbs` accept these inclusive local bounds alongside geography and conference filters. Values must be non-negative safe integers with minimum no greater than maximum. An active bound excludes unavailable capacity or location; a reported zero remains valid. Each command still makes one unchanged provider request and preserves team order, IDs, and measurements. Read the bounds from `filters` and the matching total from `count`.

Use `fbs draft picks --year 2025 --name "smith"` to search provider player names by a trimmed, case-insensitive literal substring. Combine it with college or NFL team scopes, position, round, and overall-pick bounds. Blank searches fail before a request; unavailable names do not match. The provider query, name fields, order, IDs, and precision are unchanged; `filters.name` and `count` describe the local result.

Use `fbs recruiting players --year 2026 --name "smith"` to search provider player names by a trimmed, case-insensitive literal substring. Combine it with provider filters and local star, rating, or ranking ranges. Blank searches fail before a request; unavailable names do not match. The single `/recruiting/players` query, provider order, IDs, and precision stay unchanged. The applied search appears in `filters.name` and the filtered total in `count`.

Use `fbs venues --min-capacity 50000 --max-capacity 90000` to inspect venues within an inclusive seating capacity range. Bounds must be non-negative safe integers and the minimum cannot exceed the maximum. Combine them with city, state, dome, or grass filters. Venues with unavailable capacity are excluded only when a capacity bound is supplied; zero capacity remains a valid value. These filters do not change the one query-free `/venues` request.

Recruiting player ranges support inclusive star, rating, and numerical national-ranking bounds. For example, `fbs recruiting players --year 2026 --min-stars 3 --max-stars 3 --min-ranking 100 --max-ranking 500` selects three-star recruits ranked 100 through 500. Star and ranking bounds accept non-negative safe integers; rating bounds accept finite numbers without rounding. A minimum cannot exceed its maximum. An unknown value is excluded only when that field has a supplied bound. These filters leave the provider query and result ordering unchanged.

Roster measurement filters accept non-negative safe integers: `--min-height` and `--max-height` use inches; `--min-weight` and `--max-weight` use pounds. Bounds are inclusive and each minimum must not exceed its maximum. Players with unavailable measurements are excluded only when that measurement is filtered. Combine these flags with `--position` to inspect a position group, for example `fbs roster --year 2026 --team "Florida State" --position OL --min-weight 300`.

Use `records --year 2026 --min-wins 5 --max-losses 1` to inspect season-record cohorts. `--min-wins`, `--max-wins`, `--min-losses`, and `--max-losses` are local inclusive bounds on `total.wins` and `total.losses`; split records remain unchanged. Bounds accept non-negative safe integers and each minimum must not exceed its maximum. Missing values are excluded only when that measurement is filtered. CFBD still receives only year/team/conference; `filters` records local values and `count` reflects matching rows. These are current/full-season records, not a cutoff-safe historical snapshot.

Flags described as **Local filter** in executable help are applied after CFBD responds and after the endpoint transformer runs. They are never sent to CFBD: `query` remains the exact provider request and an additive `filters` object records the supplied local filter values. String matching is case-insensitive exact matching except for the documented name substring searches, numeric bounds are inclusive, and local boolean values must be `true` or `false`.

Use `fbs roster --year 2026 --team "Florida State" --name "smith"` to search the combined player name by a trimmed, case-insensitive literal substring. It supports partial first or last names and composes with position, class-year, hometown, and measurement filters. Blank searches fail before a request; unavailable names do not match. The single `/roster` query, provider order, IDs, and measurements stay unchanged. Read the applied search from `filters.name` and the filtered total from `count`.

Every endpoint success document is limited to `25,000` Unicode code points by default, including its final newline. Configure `FBS_MAX_OUTPUT_CHARS` in the process environment first, then the current-directory `.env`; set it to a non-negative safe integer, or to `0` to explicitly disable the limit. `auth`, help, version output, and provider errors are unaffected.

Use `fbs calendar --year 2026 --min-week 0 --max-week 3` to inspect a week-number window. Bounds are inclusive non-negative safe integers and reject reversed ranges before a request. Week 0 is supported; repeated week numbers from different season types are all retained, in provider order. Only `year` enters the single `/calendar` request; applied bounds appear in `filters` and `count` describes the filtered calendar. Omitting both bounds preserves the full calendar.

Use `fbs teams --state FL --city Tallahassee` or `fbs teams fbs --year 2026 --state FL` to discover teams by provider-reported venue location. City and state are trimmed, exact, case-insensitive local matches and combine with existing filters. Use provider state values such as `FL`; substrings do not match. Each invocation retains its original single provider request, row order and numerical precision. Missing location fields are excluded only when that filter is active; `filters` and `count` describe the local result. Blank geography is rejected before requests.

When a rendered document is too large, stdout remains empty and stderr contains `output_too_large` with the request `query`, any applied `filters`, `output_characters`, and `max_output_characters`. Narrow the request or local filters, or intentionally raise `FBS_MAX_OUTPUT_CHARS`.

### Nested command parsing

Put endpoint filters after the complete command path, for example `fbs games teams --year 2026 --week 1`. A leaf inherits an explicitly supplied ancestor flag only when the leaf exposes that same flag. If the flag is supplied again after the full leaf path, the leaf value wins.

An ancestor flag unsupported by the selected leaf fails before any request with exit code 2 and `error.code: cli_parse_error`. The hint points to the exact leaf help and asks you to place filters after the full command path. This applies to executable parents with nested actions such as `teams`, `games`, `plays`, `stats season`, `stats player success`, `metrics wp`, `ratings sp`, `ratings srs`, `playoffs cfp`, and `coaches`.

All free-text query values are trimmed before validation and before the provider request. A whitespace-only name, conference, provider, category, search term, or other text filter is an `invalid_query` failure and makes no request.

## Research flows

### Discover a game and inspect it

```bash
fbs games --year 2026 --week 1 --team "Florida State"
fbs games teams --id 401752731
fbs games players --id 401752731 --category passing
fbs drives --year 2026 --week 1 --team "Florida State"
fbs plays --year 2026 --week 1 --offense "Florida State"
fbs metrics wp --game-id 401752731
fbs game box advanced --id 401752731
```

Read `games[].id` from the first response and reuse it. The weather, live-play, scoreboard, and advanced-box endpoints may be tier-restricted; authorization failures remain errors.

### Build a team and season profile

```bash
fbs teams --conference ACC --year 2026
fbs roster --year 2026 --team "Florida State"
fbs stats season --year 2026 --team "Florida State"
fbs stats season advanced --year 2026 --team "Florida State"
fbs ppa teams --year 2026 --team "Florida State" --exclude-garbage-time
fbs ratings sp --year 2026 --team "Florida State"
fbs player returning --year 2026 --team "Florida State"
```

### Follow a player from recruiting through production

```bash
fbs recruiting players --year 2023 --team "Florida State"
fbs player search --search-term "Jordan Travis" --team "Florida State"
fbs player season overview --year 2023 --player-id 4360248
fbs stats player season --year 2023 --team "Florida State" --category passing
fbs ppa players season --year 2023 --player-id 4360248
fbs draft picks --school "Florida State"
```

### Compare programs and historical context

```bash
fbs teams matchup --team1 "Florida State" --team2 Miami --min-year 2000
fbs records --team "Florida State"
fbs ratings elo --team "Florida State" --year 2025
fbs recruiting groups --team "Florida State" --start-year 2020 --end-year 2025
fbs coaches --team "Florida State"
fbs playoffs cfp participants --year 2025
```

### Inspect historical betting context

```bash
fbs lines --year 2025 --week 1 --team "Florida State"
fbs lines --game-id 401752731 --provider DraftKings
fbs teams ats --year 2025 --team "Florida State"
fbs scoreboard --conference ACC
```

`fbs lines` returns historical provider spreads, totals, and moneylines; `fbs teams ats` returns historical against-the-spread summaries. The current scoreboard may also contain embedded betting fields when CFBD supplies them. These commands only retrieve provider data and never place or modify a wager.

Keep queries narrow to reduce latency, response size, and quota use. Check `fbs info usage` when availability is uncertain. Perform interpretation after retrieval; transformers organize provider data without creating predictions or opinions.

## Output

Each successful command writes one YAML document to stdout. It identifies the command, CFBD endpoint, supplied query, result count, and endpoint-specific collection:

```yaml
command: games
endpoint: /games
query:
  year: 2024
  week: 1
  team: Florida State
count: 1
games:
  - season: 2024
    week: 1
    season_type: regular
    status: completed
    matchup: Boston College at Florida State
```

This historical response is abridged. Keys are snake_case, unavailable values are omitted, and provider IDs and numeric precision are preserved. The final collection key matches the result key in the command tables above.

When local filters were supplied, the additive `filters` key appears between `query` and `count`; `count` then describes the filtered collection. It does not change the CFBD request recorded in `query`.

For `/games`, the raw `completed` boolean is preserved and the presentation `status` is exactly `completed` or `not_completed`. A false provider value cannot reliably distinguish a scheduled game from one in progress; use `fbs scoreboard` for richer current game status. For `/drives`, each `start` and `end` keeps the display `score: "O-D"` and also exposes numeric `offense_score` and `defense_score` fields.

Failures write YAML to stderr and exit with a nonzero status, making them straightforward to handle from scripts and agents:

```yaml
error:
  code: cfbd_bad_request
  status: 400
  message: year is required when id is not specified
  command: games
  query:
    team: Florida State
  hint: Supply --year or query a game with --id.
```

Errors do not include the API key, authorization header, or a stack trace.
`output_too_large` is a local exit-2 error and includes the rendered character count and configured cap; use its hint to reduce the response before retrying.
Exit code `0` means success, help/version output, or a quiet stdout `EPIPE`.
Exit code `2` identifies a locally correctable invocation, query, or credential
configuration error. Exit code `1` covers provider, network, filesystem, and
unexpected runtime failures.

Provider calls time out after 30 seconds without an automatic retry. That failure uses `network_timeout` and suggests trying again or narrowing a large query. If `/games/teams` categories would collide after snake-case normalization, the CLI emits `cfbd_invalid_response` instead of silently overwriting a stat; retry later or report the incompatible provider response shape.

When output is piped to a consumer that exits early, stdout `EPIPE` is treated as a quiet successful termination. Other stdout failures are not suppressed, and stderr behavior is unchanged.

## Development

[Bun](https://bun.sh/) 1.3+ is used for development; npm users only need Node.js.

```bash
bun install --frozen-lockfile
bun run src/cli.ts --help
bun run dev -- games --year 2026 --team "Florida State"
bun run typecheck
bun test
bun run test:coverage
bun run check:docs
bun run build:npm
bun run test:node
bun run test:pack
bun run build:native
```

The default test suite, documentation contract check, and packed-artifact smoke are offline. Live smoke tests are opt-in, consume CFBD quota, and should only be run with explicit authorization and a user-supplied key. See [CONTRIBUTING.md](https://github.com/jvorndran/fbs-cli/blob/main/CONTRIBUTING.md) for the development workflow and [docs/releasing.md](https://github.com/jvorndran/fbs-cli/blob/main/docs/releasing.md) for the maintainer-only release process.

## Project and support

- Report reproducible bugs through [GitHub Issues](https://github.com/jvorndran/fbs-cli/issues). Redact keys and authorization data.
- Report security problems privately as described in [SECURITY.md](https://github.com/jvorndran/fbs-cli/blob/main/SECURITY.md).
- Review compatibility guarantees in [docs/compatibility.md](https://github.com/jvorndran/fbs-cli/blob/main/docs/compatibility.md).
- See release history in [CHANGELOG.md](https://github.com/jvorndran/fbs-cli/blob/main/CHANGELOG.md).

## Acknowledgments

FBS CLI is an independent community project built on the [CollegeFootballData API](https://collegefootballdata.com/) and its official [`cfbd` TypeScript client](https://github.com/CFBD/cfbd-typescript). It is not affiliated with or endorsed by CollegeFootballData or Rad Sports Analytics. Data availability, quotas, and subscription tiers are controlled by the provider.

Bundled dependency licenses are recorded in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## License

FBS CLI is available under the [MIT License](LICENSE).

Use `teams --name "state"` or `teams fbs --name "noles"` to discover teams by a trimmed, case-insensitive literal substring of any reported school, mascot, abbreviation, or alternate name. Combine the search with existing scopes and local filters. Blank searches fail before a request; unavailable labels do not match. The provider query, team order, IDs, and original labels stay unchanged; `filters.name` and `count` describe the result.

Use `venues --name "campbell"` to search provider venue names by a trimmed, case-insensitive literal substring. Combine it with city, state, dome, grass, or capacity filters. Blank searches fail before a request; unavailable names do not match. The single query-free `/venues` request, row order, IDs, and measurements remain unchanged. Read the applied search from `filters.name` and the matching total from `count`.

Use `ratings srs --year 2026 --min-rating 0 --max-rating 15` to select an inclusive cohort of provider SRS ratings; `ratings srs expanded` supports the same bounds plus its existing classification scope. Bounds accept finite signed numbers, reject reversed ranges before the single request, and preserve provider order, national rankings, and precision. A year or team is still required. Read the bounds from `filters` and the filtered total from `count`; local bounds never enter `query`.

Use `ratings fpi --year 2026 --min-fpi 0 --max-fpi 20` for inclusive local bounds on the reported top-level FPI rating. These finite signed bounds do not filter the nested FPI resume rank. A year or team remains required, and reversed ranges fail before a request. Missing ratings fail active bounds; provider order, nested metrics, and precision are retained. Bounds appear in `filters`, never the single provider `query`, and `count` reflects the filtered result.

Use `ratings sp --year YEAR --min-rating N --max-rating N` for inclusive bounds on the overall SP+ rating. Bounds accept finite signed numbers and reject reversed ranges before requesting data. They compose with team selection without changing the provider request, national ranks, row order, or precision. Read the applied bounds in `filters` and the filtered total in `count`; the offense and defense ratings are not used for these bounds.

Use `fbs ratings sp conferences --year 2026 --min-rating 0` to select conference SP+ cohorts. `--min-rating` and `--max-rating` are inclusive finite signed bounds on the reported overall rating. Reversed ranges fail before the single unchanged provider request. Results retain provider order and precision; `filters` records the local bounds and `count` reflects matches.

Use `fbs player usage --year 2026 --min-usage 0.5` for an overall usage-share cohort. `--min-usage`/`--max-usage` are inclusive finite bounds from 0 to 1 on `usage.overall`, not snap counts or percentages. Invalid or reversed ranges fail before a request. Missing overall shares fail active bounds; zero is valid. Bounds compose with the provider options but stay out of the single provider query. Shares, IDs, order and precision are unchanged; `filters` records the bounds and `count` reflects matches.

For returning passing and rushing usage, add `--min-passing-usage`/`--max-passing-usage` on `passing_usage` and `--min-rushing-usage`/`--max-rushing-usage` on `rushing_usage`. For example, `fbs player returning --year 2026 --max-passing-usage 0.2 --min-rushing-usage 0.7` selects teams with low returning passing usage and high returning rushing usage. These inclusive finite 0-to-1 bounds combine with overall usage and the existing provider scopes. Missing split values fail only active bounds for that field; zero, precision and provider order are preserved. Reversed ranges fail before the single unchanged request. Read applied bounds in `filters` and the filtered total in `count`.

Use `fbs player returning --year 2026 --min-usage 0.5` to select teams by their returning usage share. Inclusive `--min-usage`/`--max-usage` bounds accept finite values from 0 to 1 and apply to the top-level `usage`, not retained PPA or snaps. Missing usage fails an active bound; zero is valid. Bounds stay out of the single provider query and preserve row order, precision and all returned metrics. `filters` records the bounds and `count` reflects matches. Invalid or reversed bounds fail before a request; `--year` or `--team` is still required.

Use `fbs metrics wp pregame --year 2026 --min-home-win-probability 0.4 --max-home-win-probability 0.6` to select a home-probability cohort. Both bounds are inclusive finite shares from 0 to 1 on the provider's `homeWinProbability`. They compose with local home/away filters and optional provider scopes. Missing probabilities fail active bounds; zero is valid. No probability is calculated or inverted for the requested team. Bounds stay out of the single provider query; `filters` records them and `count` reflects matches. Provider spreads, precision and row order are unchanged. Invalid or reversed bounds fail before a request.

Use `fbs ppa players season --year 2026 --threshold 50 --min-average-ppa 0 --min-total-ppa 10` to select player PPA cohorts. `--min-average-ppa`/`--max-average-ppa` filter `average_ppa.all`; `--min-total-ppa`/`--max-total-ppa` filter `total_ppa.all`. Both pairs accept inclusive finite signed bounds and reject reversed ranges before a request. Missing all-play values fail only an active bound; zero is valid. Combine bounds with the existing player, team, position, and play-count scopes. The single provider query, splits, IDs, row order, and precision stay unchanged. Read applied bounds from `filters` and the matching total from `count`; `--year` or `--player-id` is still required. These are full-season provider values, not a cutoff-safe snapshot.

Use `fbs ppa teams --year 2026 --min-offense-ppa 0` to select PPA cohorts. The paired minimum and maximum bounds are inclusive finite signed numbers on `offense.overall` and `defense.overall`. Missing measurements fail only an active bound; zero is valid. Bounds compose with existing scopes, stay out of the single provider query, and preserve IDs, splits, row order and precision. `filters` records the bounds and `count` reflects matches. Reversed ranges fail before a request; existing required provider scopes still apply.

Use `fbs ppa games --year 2026 --min-offense-ppa 0` to select PPA cohorts. The paired minimum and maximum bounds are inclusive finite signed numbers on `offense.overall` and `defense.overall`. Missing measurements fail only an active bound; zero is valid. Bounds compose with existing scopes, stay out of the single provider query, and preserve IDs, splits, row order and precision. `filters` records the bounds and `count` reflects matches. Reversed ranges fail before a request; existing required provider scopes still apply.

Use `fbs ppa players games --year 2026 --week 0 --min-average-ppa 0` to select PPA cohorts. The paired minimum and maximum bounds are inclusive finite signed numbers on `average_ppa.all`. Missing measurements fail only an active bound; zero is valid. Bounds compose with existing scopes, stay out of the single provider query, and preserve IDs, splits, row order and precision. `filters` records the bounds and `count` reflects matches. Reversed ranges fail before a request; existing required provider scopes still apply.

Use `ratings sp --year YEAR --min-offense-rating N --max-offense-rating N` or `--min-defense-rating N --max-defense-rating N` to select cohorts by the reported unit ratings. Bounds are inclusive finite signed numbers on `offense.rating` and `defense.rating`; smaller defense ratings are not inverted. They combine with overall rating bounds and team selection, preserving the single provider request, national ranks, precision, and row order. Reversed ranges fail before fetching; missing unit ratings fail only their active bounds. Local values appear in `filters`, never `query`, and `count` reflects matches.

Use `fbs player usage --year 2026 --min-pass-usage 0.5 --max-rush-usage 0.3` to select players by the reported `usage.pass` and `usage.rush` shares. Each split accepts inclusive finite `--min-`/`--max-` bounds from 0 to 1. They combine with overall usage bounds and provider scopes. Missing split values fail only active split bounds; zero is valid. Invalid or reversed bounds fail before a request. The CLI still makes one unchanged provider query and preserves IDs, order, precision, and all returned metrics. These are usage shares, not snap counts or target shares.

Use `fbs ppa players games --year 2026 --week 0 --min-pass-ppa 0 --max-rush-ppa 0.5` to filter reported average passing and rushing PPA. The paired `--min-pass-ppa`/`--max-pass-ppa` and `--min-rush-ppa`/`--max-rush-ppa` bounds are inclusive finite signed numbers on `average_ppa.pass` and `average_ppa.rush`. Missing splits fail only an active bound, and zero is valid. Reversed ranges fail before the single request. Bounds compose with existing local filters and provider scopes, appear in `filters`, and stay out of the provider query. Row order, IDs, precision, and scope requirements remain unchanged.

Use `fbs ppa players season --year 2026 --min-pass-ppa 0 --max-rush-ppa 0.5` to filter reported average passing and rushing PPA. The paired `--min-pass-ppa`/`--max-pass-ppa` and `--min-rush-ppa`/`--max-rush-ppa` bounds are inclusive finite signed numbers on `average_ppa.pass` and `average_ppa.rush`. Missing splits fail only an active bound, and zero is valid. Reversed ranges fail before the single request. Bounds compose with existing local filters and provider scopes, appear in `filters`, and stay out of the provider query. Row order, IDs, precision, and scope requirements remain unchanged.

`player usage` also accepts local `--min-standard-downs-usage`, `--max-standard-downs-usage`, `--min-passing-downs-usage` and `--max-passing-downs-usage` bounds on reported `usage.standard_downs` and `usage.passing_downs`. Bounds are finite, inclusive shares from 0 to 1 and compose with overall/passing/rushing usage and provider scopes. Missing situational values fail an active bound; omitted bounds preserve the full result. Filters appear separately from the unchanged provider query, and `count` reflects the selected rows. These situational shares do not identify play types.

Use `fbs wepa team season --year 2026 --min-success-rate 0.4 --max-success-rate-allowed 0.4` to select teams by reported total success rate and success rate allowed. The inclusive `--min-success-rate`/`--max-success-rate` bounds apply to `success_rate.total`; `--min-success-rate-allowed`/`--max-success-rate-allowed` apply to `success_rate_allowed.total`. Bounds must be finite shares from 0 to 1; invalid or reversed ranges fail before a request. They compose with total EPA bounds and provider year/team/conference scopes after the single GET. Missing totals fail only an active bound on that field. Provider order, IDs and precision remain unchanged; `filters` records the bounds and `count` reports matches.

Use `coaches seasons --year YEAR --min-wins 10 --max-losses 2` to inspect coach-season records with inclusive win/loss bounds. `--min-wins`, `--max-wins`, `--min-losses` and `--max-losses` accept non-negative safe integers; reversed ranges fail before a request. These local filters combine with the existing provider scopes without entering the single `/coaches/seasons` query. Missing measurements fail only a bound for that field; zero records, IDs, ties, precision and provider order are preserved. Read the applied bounds in `filters` and the filtered total in `count`.

Use `wepa team season` with `--min-passing-downs-success-rate`/`--max-passing-downs-success-rate` and `--min-standard-downs-success-rate`/`--max-standard-downs-success-rate` to filter offensive splits. Append `-allowed` to each flag for defensive splits. These inclusive local bounds accept finite numbers from 0 to 1 and compose with total success-rate, EPA and provider filters. Missing split values fail only an active bound. Reversed or invalid bounds fail before a request. Provider query fields, row order and numerical precision stay unchanged; `filters` records the bounds and `count` reflects matching teams.

Use `ratings fpi --year 2026 --min-offense-efficiency 80 --max-defense-efficiency 60` to filter reported unit efficiencies. Each of `overall`, `offense`, `defense` and `special-teams` supports inclusive `--min-<unit>-efficiency`/`--max-<unit>-efficiency` bounds from 0 to 100. These apply to the corresponding nested `efficiencies` values and combine with top-level FPI bounds and provider scopes after one unchanged request. Missing values fail only an active bound for that unit. Invalid or reversed ranges fail before a request. Provider order, zero and precision are preserved; `filters` records the bounds and `count` reports matches.

Use `ratings sp --year 2026 --min-special-teams-rating 0` for special-teams SP+ cohorts. `--min-special-teams-rating` and `--max-special-teams-rating` are inclusive finite signed bounds on `special_teams.rating`. They compose with overall, offense and defense bounds and team selection. Missing values fail an active bound; reversed ranges fail before fetching. The single provider request, national rankings, row order and precision stay unchanged. Applied bounds appear in `filters`, with matches in `count`.

Use `fbs player returning --year 2026 --min-total-ppa 0 --max-total-passing-ppa 10` to select teams by reported returning PPA totals. Inclusive `--min-total-ppa`/`--max-total-ppa`, `--min-total-passing-ppa`/`--max-total-passing-ppa`, `--min-total-receiving-ppa`/`--max-total-receiving-ppa` and `--min-total-rushing-ppa`/`--max-total-rushing-ppa` apply to `total_ppa`, `total_passing_ppa`, `total_receiving_ppa` and `total_rushing_ppa`. Bounds accept finite signed numbers and combine with usage bounds and year, team or conference scopes. These are provider totals, not PPA shares or per-play averages. Missing values fail only active bounds; zero, precision and provider order remain intact. Bounds appear in `filters`, never in the single provider query; `count` reflects matches. Reversed ranges fail before a request, and year or team remains required.

Use `fbs recruiting players --year 2026 --position LB --min-height 72 --min-weight 200` to select recruits by provider-reported height and weight. Inclusive `--min-height`/`--max-height` and `--min-weight`/`--max-weight` accept finite non-negative numbers in the provider's original units, with no conversion or rounding. They combine with name, star, rating and ranking filters and provider scopes. Missing height or weight fails only an active bound on that field; zero and provider order are preserved. Bounds appear in `filters`, never in the single `/recruiting/players` query, and `count` reflects matches. Reversed ranges fail before a request; year or team remains required.

Use `fbs draft picks --year 2026 --position LB --min-height 72 --min-weight 200` to select draft picks by provider-reported height and weight. Inclusive `--min-height`/`--max-height` and `--min-weight`/`--max-weight` accept finite non-negative numbers in the provider's original units, with no conversion or rounding. They combine with name, round and overall-pick filters and provider scopes. Missing measurements fail only active bounds on that field; zero, IDs and provider order are preserved. Bounds appear in `filters`, never in the single `/draft/picks` query, and `count` reflects matches. Reversed ranges fail before a request.

Use `fbs draft picks --year 2026 --min-pre-draft-grade 6 --max-pre-draft-grade 7` to select picks by the provider's reported pre-draft grade. Bounds are inclusive finite numbers in the original grading scale; no conversion, rounding or assumed scale limits are applied. Missing grades fail only active grade bounds. Combine these local filters with name, round, overall-pick, height and weight filters and provider scopes. Applied values appear in `filters`, never in the single `/draft/picks` request. Provider order, IDs, zero and full precision are preserved. Reversed ranges fail before a request.

Use `fbs draft picks --year 2026 --max-pre-draft-ranking 50 --max-pre-draft-position-ranking 5` to select picks by the provider's reported overall and position pre-draft rankings. Each ranking supports inclusive `--min-` and `--max-` bounds using non-negative integers, including zero. These fields are distinct from draft pick numbers and pre-draft grades; the CLI never calculates or renumbers rankings. Missing rankings fail only active bounds. The filters compose with existing draft filters and provider scopes, appear in `filters` and stay out of the single `/draft/picks` request. Provider order, IDs and values are preserved. Invalid or reversed ranges fail before a request.

Use `fbs roster --year 2026 --team "Florida State" --min-class-year 3 --max-class-year 4` to select a range of provider-reported class years. Bounds are inclusive non-negative safe integers, including zero; reversed ranges fail before requesting data. A missing class year fails an active bound. These local filters intersect with exact `--class-year`, name, position, hometown and measurement filters. They appear in `filters.min_class_year` and `filters.max_class_year`, stay out of the single `/roster` request, and preserve player IDs, order and values. Class year is the provider's roster `year` field, distinct from the requested season.

Use `fbs venues --min-construction-year 1900 --max-construction-year 1949` for a cohort by provider-reported construction year. Both bounds are inclusive non-negative safe integers, including zero. Reversed ranges fail before requesting data. Missing construction years fail an active bound; other venue values, IDs and order stay intact. These local filters intersect with venue name, city, state, dome, grass and capacity filters. Read the applied bounds from `filters.min_construction_year` and `filters.max_construction_year`; the single `/venues` request still has no query parameters.

Use `fbs venues --min-latitude 30 --max-latitude 31 --min-longitude -85 --max-longitude -84` to select venues in a geographic box. Each bound is optional and inclusive. Latitude bounds must be finite numbers from -90 to 90; longitude bounds must be from -180 to 180. Minimum must not exceed maximum on either axis, so wrapped longitude ranges are rejected before a request. A missing coordinate fails only an active bound on that axis. These local filters intersect with the existing venue filters, preserve row order and coordinate precision, and appear in `filters.min_latitude`, `filters.max_latitude`, `filters.min_longitude`, and `filters.max_longitude`. The single `/venues` request still has no query parameters.

`fbs venues --min-elevation 5000 --max-elevation 6000` filters reported elevation in provider units, with inclusive finite bounds. Negative and fractional bounds are allowed; reversed bounds fail before fetching. CFBD reports elevation as a string: only finite signed decimal strings match an active bound, with surrounding whitespace ignored for comparison. Missing, blank, unit-suffixed, exponent and hexadecimal values do not match. YAML preserves the original elevation string. Bounds intersect with other venue filters after one query-free GET and appear in `filters`; no unit conversion is applied.

Use `fbs roster --year 2026 --city "Tallahassee" --state FL` to select players by provider-reported hometown city. The city match is exact, trimmed and case-insensitive; punctuation is literal. Blank city filters fail before a request, and unavailable cities do not match. Combine city with existing roster cohorts. The applied value appears in `filters.city`, stays out of the single `/roster` query, and preserves player order, IDs and measurements.

Use `fbs roster --year 2026 --min-jersey 50 --max-jersey 79` to select a range of provider-reported jersey numbers. Either bound can stand alone. Bounds are inclusive non-negative safe integers, including zero; reversed ranges fail before requesting data. Missing jersey numbers fail an active bound. These local filters intersect with exact `--jersey` and the other roster cohorts, preserve player IDs, order and values, and appear in `filters.min_jersey` and `filters.max_jersey`. The single `/roster` query stays unchanged. Jersey numbers do not establish a player's position or eligibility.

Use `fbs conferences --classification fbs --name coast` to discover conferences locally, or `fbs conferences --id 3` to look up an exact numeric conference ID. IDs accept non-negative safe integers, including zero; invalid IDs fail before fetching. Classification accepts `fbs`, `fcs`, `ii`, or `iii`; `--name` is a trimmed, case-insensitive literal substring of the full or short name. `--abbreviation` matches the trimmed exact abbreviation case-insensitively. All filters intersect after one query-free `/conferences` request. Missing fields fail only an active filter on that field. Blank text and invalid classifications fail before fetching. IDs, provider values and row order are preserved; `filters` records the supplied values and `count` reports matches. Omitting filters retains the complete list.

Use `fbs draft teams --name TEXT` to search a case-insensitive literal substring of the provider display name, nickname or location. Use `--location NAME` for an exact case-insensitive location match. Both values are trimmed; blank values fail before fetching. Filters intersect after one query-free `/draft/teams` request and appear in `filters`, with the matching row count in `count`. Provider values and row order are preserved; missing names do not match a name search unless another searched field matches. For example, `fbs draft teams --location "New York" --name jets` selects the Jets from that location.

Use `fbs draft positions --name back` to find position names containing a literal substring, or `--abbreviation QB` for an exact abbreviation match. Both filters trim whitespace, ignore case and intersect after one query-free `/draft/positions` GET. Name searches only the provider name, not the abbreviation. Blank inputs fail before fetching. YAML records the applied `filters` and matching `count`, preserving provider values and row order; omitting filters returns all positions.

Use `fbs calendar --year 2026 --season-type regular` to select an exact provider-reported season type locally. It combines with inclusive `--min-week` and `--max-week` bounds, including Week 0. All six standard season-type values are accepted; `both` matches only rows labeled `both` and does not expand to regular plus postseason. Only `year` enters the single `/calendar` request. Applied filters and matching count appear in YAML; provider values and order are preserved. Omitting `--season-type` keeps all types.

Use `fbs venues --id N` for an exact numeric venue ID. IDs accept non-negative safe integers, including zero; invalid values fail before fetching. ID matching intersects with the other local filters after one query-free `/venues` GET, and rows without an ID do not match. YAML records `filters.id` and the matching count while preserving provider values and row order.

Use `fbs venues --country-code US --timezone America/New_York` to select venues by the provider country code and timezone. Each filter is an exact case-insensitive match after trimming input whitespace; blank inputs fail before fetching. Values are matched as reported, without resolving timezone aliases. Both filters intersect with ID and other venue filters after one query-free `/venues` GET. Missing fields fail an active filter. YAML records `filters.country_code`, `filters.timezone` and the matching count, preserving provider values and row order.

Use `fbs scoreboard --id 401000001` to select one exact provider game ID from the current scoreboard. The ID is a non-negative safe integer, including zero, and combines with team, status and venue filters. It appears in `filters.id` and stays out of the single `/scoreboard` query, which retains conference and classification scopes. Invalid IDs fail before fetching; an ID missing from the scoreboard returns an empty list. Game values, betting precision and provider order are preserved.

Use `fbs calendar --year 2026 --from-date 2026-08-27 --to-date 2026-09-03` to select weeks by their reported start date. Bounds are optional and inclusive YYYY-MM-DD dates; matching uses the date prefix of `start_date` without timezone conversion, not game dates or week overlap. Invalid or reversed bounds fail before fetching. Missing or unrecognized start dates fail an active date filter. Date bounds intersect with week and season-type filters after one year-only `/calendar` request. YAML records `filters.from_date`, `filters.to_date` and the matching count, preserving provider order and values.

Use `fbs scoreboard --neutral-site true --conference-game false` to filter the reported game-context flags locally. Each option requires `true` or `false`; missing flags match neither value when filtered. Both intersect with existing local filters after the single conference/classification-scoped `/scoreboard` request. YAML records `filters.neutral_site` and `filters.conference_game`, including false, and the matching count. Provider order, game values and betting precision are preserved.

Use `fbs scoreboard --team-id N` to find games where either reported home or away team ID equals N. IDs accept non-negative safe integers, including zero; invalid values fail before fetching. The local filter intersects with game ID, game context and existing filters after one conference/classification-scoped `/scoreboard` request. Missing IDs fail an active filter. YAML records `filters.team_id` and the matching count, retaining provider order, game values and betting precision.

Use `fbs scoreboard --from-date 2026-08-27 --to-date 2026-08-29` to select an inclusive window on the provider's reported start-date prefix. Dates require valid `YYYY-MM-DD` values; reversed bounds fail before fetching. The filter uses the reported date without timezone conversion, so `2026-08-27T23:00:00-04:00` matches August 27. Missing or unrecognized start dates fail an active date filter. Bounds intersect with the existing local filters after one conference/classification-scoped `/scoreboard` request and appear in `filters.from_date` and `filters.to_date`. Provider order, timestamps and betting precision are preserved.

Use `fbs scoreboard --min-period 3 --max-period 4` to select games by the reported period. Both bounds are inclusive non-negative safe integers, including zero; a minimum greater than the maximum fails before fetching. Omit either bound for an open range. Games with missing periods fail an active bound and remain in unfiltered results. The bounds combine with existing local filters after one conference/classification-scoped `/scoreboard` request. YAML records `filters.min_period`, `filters.max_period` and the matching count while preserving game values and provider order. Period numbers are matched as reported; the CLI does not infer game status or label overtime.

Use `fbs scoreboard --min-home-points 14 --max-away-points 7` to filter reported home and away points. Each side supports inclusive `--min-` and `--max-` bounds as non-negative safe integers, including zero. Invalid or reversed ranges fail before fetching. Missing points fail an active bound for that side. The bounds intersect with existing local filters after one conference/classification-scoped GET. YAML echoes supplied bounds in `filters` and the matching `count`, preserving provider order and values.

Use `fbs games weather --year 2026 --min-wind-speed 10 --max-wind-speed 20` to select reported wind speeds in mph. Both bounds accept finite numbers, including zero and fractions, and are inclusive. Reversed bounds fail before fetching. Missing speeds fail an active bound. The bounds combine with the existing local conditions after one request using the supplied provider scopes; they stay out of the provider query and appear in YAML `filters`. Order, reported speeds and other provider measurements retain their precision.

Use `fbs games weather --year 2026 --min-humidity 0 --max-humidity 20` to select reported humidity in percent. Both bounds are optional, inclusive and finite; zero and fractional values are supported. Reversed bounds fail before fetching. Missing measurements fail an active bound and remain in unfiltered results. These local filters intersect with the existing weather filters after one provider-scoped GET and appear in YAML `filters`. The provider query, row order and measurement precision stay unchanged; no conversion or weather classification is applied.

Use `fbs games weather --year 2026 --min-precipitation 0 --max-precipitation 20` to select reported precipitation in inches. Both bounds are optional, inclusive and finite; zero and fractional values are supported. Reversed bounds fail before fetching. Missing measurements fail an active bound and remain in unfiltered results. These local filters intersect with the existing weather filters after one provider-scoped GET and appear in YAML `filters`. The provider query, row order and measurement precision stay unchanged; no conversion or weather classification is applied.

Use `fbs games weather --year 2026 --min-snowfall 0 --max-snowfall 20` to select reported snowfall in inches. Both bounds are optional, inclusive and finite; zero and fractional values are supported. Reversed bounds fail before fetching. Missing measurements fail an active bound and remain in unfiltered results. These local filters intersect with the existing weather filters after one provider-scoped GET and appear in YAML `filters`. The provider query, row order and measurement precision stay unchanged; no conversion or weather classification is applied.

`fbs drives --min-yards N --max-yards N` filters reported drive yardage locally with inclusive finite bounds. Negative and decimal yards are supported. Missing yardage fails an active bound. The bounds intersect with result and scoring filters after one scoped GET; provider values, precision and order are preserved. The bounds appear in `filters`, stay out of `query`, and require `--year`; reversed ranges fail before a request.

`fbs drives --min-plays N --max-plays N` filters reported drive play counts locally with inclusive non-negative safe-integer bounds. Zero is supported; missing counts fail an active bound. Play counts intersect with yardage, result and scoring filters after one scoped GET, preserve provider values and order, and appear in `filters`. Invalid or reversed bounds fail before a request; `--year` is still required.

Use `fbs games --year 2026 --min-attendance 50000` to select reported attendance locally. `--min-attendance` and `--max-attendance` are inclusive non-negative safe integers; either bound can be used alone, and reversed bounds fail before fetching. An active bound excludes missing attendance and preserves reported zero. The bounds intersect with existing local filters after one scoped GET, appear in `filters`, and stay out of the provider query. Record order and provider values are preserved.

Use `fbs plays --year 2026 --week 1 --min-distance 10` to select plays by reported distance to gain. `--min-distance` and `--max-distance` are inclusive non-negative safe integers; either bound can be used alone. Invalid or reversed bounds fail before fetching. Missing distance fails an active bound; zero is preserved. Bounds intersect with existing local filters after one scoped GET, appear in `filters`, and stay out of the provider query. Distances and other provider values retain their precision and order.
