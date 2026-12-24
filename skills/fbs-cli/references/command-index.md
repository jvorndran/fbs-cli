# FBS command filters

Use this reference to select a command and its accepted filters. Put filters after
the complete command path. Executable `fbs <complete leaf path> --help` remains
authoritative for validation rules, enum choices, and examples.

## Derived report exception

`fbs analyze team --year YEAR --team "TEAM"` accepts optional mutually exclusive
`--as-of` and `--before-game-id` cutoffs, plus `--season-type` and
`--classification`. It returns compact team, games, record, efficiency, drives,
PROE, player, and adjusted-rank analysis.

## Account, teams, and reference data

| Command | Filters |
|---|---|
| `fbs info` | None. |
| `fbs info usage` | `--api`, `--days`, `--limit` |
| `fbs conferences` | `--id`, `--classification`, `--name`, `--abbreviation` |
| `fbs talent` | `--year`, `--team`, `--min-talent`, `--max-talent` |
| `fbs venues` | `--min-latitude`, `--max-latitude`, `--min-longitude`, `--max-longitude`, `--id`, `--name`, `--city`, `--state`, `--country-code`, `--timezone`, `--dome`, `--grass`, `--min-construction-year`, `--max-construction-year`, `--min-capacity`, `--max-capacity` |
| `fbs records` | `--year`, `--team`, `--conference`, `--min-wins`, `--max-wins`, `--min-losses`, `--max-losses` |
| `fbs calendar` | `--year`, `--season-type`, `--min-week`, `--max-week`, `--from-date`, `--to-date` |
| `fbs scoreboard` | `--from-date`, `--to-date`, `--conference`, `--classification`, `--id`, `--team-id`, `--team`, `--status`, `--venue`, `--neutral-site`, `--conference-game`, `--min-period`, `--max-period` |
| `fbs teams` | `--conference`, `--year`, `--name`, `--classification`, `--city`, `--state`, `--min-capacity`, `--max-capacity` |
| `fbs teams fbs` | `--year`, `--name`, `--conference`, `--city`, `--state`, `--min-capacity`, `--max-capacity` |
| `fbs teams matchup` | `--team1`, `--team2`, `--min-year`, `--max-year` |
| `fbs teams ats` | `--year`, `--team`, `--conference`, `--min-games`, `--max-games`, `--min-avg-cover-margin`, `--max-avg-cover-margin` |
| `fbs roster` | `--year`, `--team`, `--classification`, `--name`, `--position`, `--city`, `--state`, `--country`, `--jersey`, `--min-jersey`, `--max-jersey`, `--class-year`, `--min-class-year`, `--max-class-year`, `--min-height`, `--max-height`, `--min-weight`, `--max-weight` |

Roster `--name TEXT` searches the combined player name by a trimmed, case-insensitive literal substring. It composes with existing local filters, rejects blank searches before a request, and excludes unavailable names. The one `/roster` query, provider order, IDs, and precision are unchanged; `filters.name` and `count` describe the local result. Other string filters retain exact matching.

For historical ATS cohorts, use `teams ats --year YEAR --min-games 10 --min-avg-cover-margin 0`. Games bounds accept non-negative safe integers; average-cover-margin bounds accept finite signed numbers. Bounds are inclusive and reject reversed ranges before a request. Missing values fail only an active bound. The provider query stays year/team/conference; order, IDs, and full precision are preserved. Read local bounds from `filters` and matches from `count`. These are full-season summaries, not cutoff-safe historical snapshots or betting recommendations.

## Games, drives, and plays

| Command | Filters |
|---|---|
| `fbs games` | `--id`, `--year`, `--week`, `--team`, `--home`, `--away`, `--conference`, `--season-type`, `--classification`, `--competition`, `--round`, `--completed`, `--neutral-site`, `--conference-game`, `--venue` |
| `fbs games teams` | `--id`, `--year`, `--week`, `--team`, `--conference`, `--season-type`, `--classification` |
| `fbs games players` | `--id`, `--year`, `--week`, `--team`, `--conference`, `--category`, `--season-type`, `--classification` |
| `fbs games weather` | `--game-id`, `--year`, `--week`, `--team`, `--conference`, `--season-type`, `--classification`, `--indoors`, `--weather-condition`, `--min-temperature`, `--max-temperature` |
| `fbs games media` | `--year`, `--week`, `--team`, `--conference`, `--media-type`, `--season-type`, `--classification` |
| `fbs lines` | `--game-id`, `--year`, `--week`, `--season-type`, `--team`, `--home`, `--away`, `--conference`, `--provider` |
| `fbs game box advanced` | `--id`, `--team`, `--player`, `--position` |
| `fbs live plays` | `--game-id`, `--team`, `--period`, `--play-type`, `--scoring`, `--success`, `--rush-pass`, `--garbage-time` |
| `fbs drives` | `--year`, `--week`, `--team`, `--offense`, `--defense`, `--conference`, `--offense-conference`, `--defense-conference`, `--season-type`, `--classification`, `--result`, `--scoring` |
| `fbs plays` | `--year`, `--week`, `--team`, `--offense`, `--defense`, `--conference`, `--offense-conference`, `--defense-conference`, `--play-type`, `--season-type`, `--classification`, `--period`, `--down`, `--scoring`, `--min-yards-gained`, `--max-yards-gained`, `--min-ppa`, `--max-ppa` |
| `fbs plays stats` | `--game-id`, `--athlete-id`, `--stat-type-id`, `--year`, `--week`, `--team`, `--conference`, `--season-type`, `--period`, `--down` |
| `fbs plays stats types` | None. |
| `fbs plays types` | None. |

## Statistics, players, and metrics

| Command | Filters |
|---|---|
| `fbs stats game advanced` | `--year`, `--team`, `--week`, `--opponent`, `--season-type`, `--exclude-garbage-time`, `--game-id` |
| `fbs stats game havoc` | `--year`, `--week`, `--team`, `--opponent`, `--season-type`, `--game-id` |
| `fbs stats season` | `--year`, `--team`, `--conference`, `--start-week`, `--end-week`, `--classification` |
| `fbs stats season advanced` | `--year`, `--team`, `--start-week`, `--end-week`, `--classification`, `--exclude-garbage-time` |
| `fbs stats player season` | `--year`, `--team`, `--conference`, `--start-week`, `--end-week`, `--category`, `--season-type`, `--player`, `--stat-type` |
| `fbs stats player success` | `--year`, `--player-id`, `--team`, `--conference`, `--start-week`, `--end-week`, `--threshold`, `--season-type`, `--exclude-garbage-time`, `--player` |
| `fbs stats player success game` | `--year`, `--week`, `--player-id`, `--team`, `--conference`, `--threshold`, `--season-type`, `--exclude-garbage-time`, `--player` |
| `fbs stats categories` | None. |
| `fbs player usage` | `--year`, `--team`, `--conference`, `--player-id`, `--position`, `--exclude-garbage-time`, `--min-usage`, `--max-usage`, `--min-pass-usage`, `--max-pass-usage`, `--min-rush-usage`, `--max-rush-usage`, `--min-standard-downs-usage`, `--max-standard-downs-usage`, `--min-passing-downs-usage`, `--max-passing-downs-usage` |
| `fbs player search` | `--search-term`, `--year`, `--team`, `--position` |
| `fbs player season overview` | `--year`, `--player-id` |
| `fbs player returning` | `--year`, `--team`, `--conference`, `--min-usage`, `--max-usage`, `--min-passing-usage`, `--max-passing-usage`, `--min-rushing-usage`, `--max-rushing-usage`, `--min-total-ppa`, `--max-total-ppa`, `--min-total-passing-ppa`, `--max-total-passing-ppa`, `--min-total-receiving-ppa`, `--max-total-receiving-ppa`, `--min-total-rushing-ppa`, `--max-total-rushing-ppa` |
| `fbs player portal` | `--year`, `--name`, `--origin`, `--destination`, `--position`, `--eligibility`, `--min-rating`, `--max-rating`, `--min-stars`, `--max-stars`, `--from-date`, `--to-date` |
| `fbs ppa predicted` | `--down`, `--distance` |
| `fbs ppa teams` | `--year`, `--team`, `--conference`, `--classification`, `--exclude-garbage-time`, `--min-offense-ppa`, `--max-offense-ppa`, `--min-defense-ppa`, `--max-defense-ppa` |
| `fbs ppa games` | `--year`, `--week`, `--team`, `--conference`, `--season-type`, `--classification`, `--exclude-garbage-time`, `--game-id`, `--opponent`, `--min-offense-ppa`, `--max-offense-ppa`, `--min-defense-ppa`, `--max-defense-ppa` |
| `fbs ppa players games` | `--year`, `--week`, `--team`, `--position`, `--player-id`, `--threshold`, `--season-type`, `--exclude-garbage-time`, `--game-id`, `--player`, `--opponent`, `--min-pass-ppa`, `--max-pass-ppa`, `--min-rush-ppa`, `--max-rush-ppa`, `--min-average-ppa`, `--max-average-ppa` |
| `fbs ppa players season` | `--year`, `--team`, `--conference`, `--position`, `--player-id`, `--threshold`, `--exclude-garbage-time`, `--player`, `--min-pass-ppa`, `--max-pass-ppa`, `--min-rush-ppa`, `--max-rush-ppa`, `--min-average-ppa`, `--max-average-ppa`, `--min-total-ppa`, `--max-total-ppa` |
| `fbs metrics wp` | `--game-id`, `--period` |
| `fbs metrics wp pregame` | `--year`, `--week`, `--team`, `--season-type`, `--home`, `--away`, `--min-home-win-probability`, `--max-home-win-probability` |
| `fbs metrics fg ep` | None. |
| `fbs wepa team season` | `--year`, `--team`, `--conference`, `--min-epa`, `--max-epa`, `--min-epa-allowed`, `--max-epa-allowed`, `--min-passing-epa`, `--max-passing-epa`, `--min-rushing-epa`, `--max-rushing-epa`, `--min-passing-epa-allowed`, `--max-passing-epa-allowed`, `--min-rushing-epa-allowed`, `--max-rushing-epa-allowed`, `--min-passing-downs-success-rate`, `--max-passing-downs-success-rate`, `--min-standard-downs-success-rate`, `--max-standard-downs-success-rate`, `--min-passing-downs-success-rate-allowed`, `--max-passing-downs-success-rate-allowed`, `--min-standard-downs-success-rate-allowed`, `--max-standard-downs-success-rate-allowed`, `--min-success-rate`, `--max-success-rate`, `--min-success-rate-allowed`, `--max-success-rate-allowed` |
| `fbs wepa players passing` | `--year`, `--team`, `--conference`, `--position`, `--player`, `--min-plays`, `--min-wepa`, `--max-wepa` |
| `fbs wepa players rushing` | `--year`, `--team`, `--conference`, `--position`, `--player`, `--min-plays`, `--min-wepa`, `--max-wepa` |
| `fbs wepa players kicking` | `--year`, `--team`, `--conference`, `--player`, `--min-attempts`, `--min-paar`, `--max-paar` |

Use `wepa team season --year 2026 --max-passing-epa-allowed 0 --max-rushing-epa-allowed 0` to select teams by reported `epa_allowed.passing` and `epa_allowed.rushing`. Each split accepts inclusive finite signed `--min-`/`--max-` bounds. They combine with offensive splits, total EPA, success-rate bounds and provider scopes after one unchanged request. Missing split values fail only active bounds for that field. Reversed ranges fail before a request; provider order, IDs, zero and precision are preserved. Applied bounds appear in `filters`.

Use `wepa team season --year 2026 --min-passing-epa 0 --max-rushing-epa 0` to select teams by reported `epa.passing` and `epa.rushing`. Each split accepts inclusive finite signed `--min-`/`--max-` bounds. They combine with total EPA, success-rate bounds and provider scopes after the single unchanged request. Missing split values fail only active bounds for that field. Reversed ranges fail before a request; order, IDs, zero and full precision are preserved. Read applied bounds in `filters` and the match total in `count`.

Use `wepa team season --year 2026 --min-epa 0 --max-epa-allowed 0` to select teams by reported total EPA and total EPA allowed. The inclusive `--min-epa`/`--max-epa` bounds apply to `epa.total`; `--min-epa-allowed`/`--max-epa-allowed` apply to `epa_allowed.total`. Bounds accept finite signed numbers and reject reversed ranges before requesting data. They combine locally after the single year/team/conference query. Missing totals fail only an active bound for that field. Results preserve provider order and precision; `filters` records the bounds and `count` reports matches. These are full-season provider metrics; the CLI does not derive a net rating or pregame forecast.

For `wepa players passing` and `wepa players rushing`, use `--min-wepa` or `--max-wepa` to filter the reported weighted EPA. Bounds are inclusive and accept finite signed numbers. They compose with the player and play-count filters. Missing WEPA values are excluded when either bound is active.

For `wepa players kicking`, use `--min-paar` or `--max-paar` to filter the reported PAAR. Bounds are inclusive and accept finite signed numbers. They compose with `--player` and `--min-attempts`. Missing PAAR values are excluded when either bound is active.

## Recruiting, ratings, playoffs, draft, and coaches

Recruiting players `--name TEXT` is a trimmed, case-insensitive literal substring search on provider names, applied locally after the single `/recruiting/players` request. It composes with star/rating/ranking ranges and provider scopes; blank text fails before a request, unavailable names do not match. `filters.name` and `count` describe the result; query, provider order, IDs, and precision stay unchanged.

| Command | Filters |
|---|---|
| `fbs recruiting players` | `--year`, `--team`, `--classification`, `--position`, `--state`, `--name`, `--min-stars`, `--max-stars`, `--min-rating`, `--max-rating`, `--min-ranking`, `--max-ranking`, `--min-height`, `--max-height`, `--min-weight`, `--max-weight` |
| `fbs recruiting teams` | `--year`, `--team`, `--max-rank`, `--min-points`, `--max-points` |
| `fbs recruiting groups` | `--conference`, `--start-year`, `--end-year`, `--recruit-type`, `--team`, `--position-group`, `--min-commits`, `--max-commits`, `--min-average-stars`, `--max-average-stars` |
| `fbs ratings sp` | `--year`, `--team`, `--min-rating`, `--max-rating`, `--min-offense-rating`, `--max-offense-rating`, `--min-defense-rating`, `--max-defense-rating`, `--min-special-teams-rating`, `--max-special-teams-rating` |
| `fbs ratings sp conferences` | `--year`, `--conference`, `--classification`, `--min-rating`, `--max-rating` |
| `fbs ratings srs` | `--year`, `--team`, `--conference`, `--min-rating`, `--max-rating` |
| `fbs ratings srs expanded` | `--year`, `--team`, `--conference`, `--min-rating`, `--max-rating`, `--classification` |
| `fbs ratings elo` | `--year`, `--week`, `--team`, `--conference`, `--season-type`, `--min-elo`, `--max-elo` |
| `fbs ratings fpi` | `--year`, `--team`, `--conference`, `--min-fpi`, `--max-fpi`, `--min-overall-efficiency`, `--max-overall-efficiency`, `--min-offense-efficiency`, `--max-offense-efficiency`, `--min-defense-efficiency`, `--max-defense-efficiency`, `--min-special-teams-efficiency`, `--max-special-teams-efficiency` |
| `fbs rankings` | `--year`, `--week`, `--poll`, `--season-type`, `--latest`, `--final` |
| `fbs playoffs cfp` | `--year` |
| `fbs playoffs cfp participants` | `--year` |
| `fbs playoffs cfp games` | `--year`, `--round` |
| `fbs draft teams` | `--name`, `--location` (local) |
| `fbs draft positions` | `--name`, `--abbreviation` (local) |
| `fbs draft picks` | `--name`, `--year`, `--team`, `--school`, `--conference`, `--position`, `--round`, `--min-overall`, `--max-overall`, `--min-height`, `--max-height`, `--min-weight`, `--max-weight`, `--min-pre-draft-grade`, `--max-pre-draft-grade`, `--min-pre-draft-ranking`, `--max-pre-draft-ranking`, `--min-pre-draft-position-ranking`, `--max-pre-draft-position-ranking` |
| `fbs coaches` | `--first-name`, `--last-name`, `--min-year`, `--max-year`, `--team`, `--year` |
| `fbs coaches profile` | `--coach-id` |
| `fbs coaches seasons` | `--coach-id`, `--min-year`, `--max-year`, `--team`, `--year`, `--min-wins`, `--max-wins`, `--min-losses`, `--max-losses` |
| `fbs coaches tenures` | `--active`, `--coach-id`, `--team`, `--year`, `--is-interim`, `--attribution-complete`, `--min-seasons`, `--max-seasons` |

For coaching-tenure cohorts, use `--is-interim true|false`, `--attribution-complete true|false`, and inclusive `--min-seasons`/`--max-seasons` bounds on the provider's `seasons` count. Bounds must be ordered non-negative safe integers. These filters run locally after one `/coaches/tenures` request and compose with its provider flags. Unavailable values fail only the active filter on that field. Applied values, including `false` and zero, appear in `filters`; `count` reflects the matching rows. Provider query fields, IDs, order, records, and precision stay intact.

Use `records --year 2026 --min-wins 5 --max-losses 1` to inspect season-record cohorts. `--min-wins`, `--max-wins`, `--min-losses`, and `--max-losses` are local inclusive bounds on `total.wins` and `total.losses`; split records remain unchanged. Bounds accept non-negative safe integers and each minimum must not exceed its maximum. Missing values are excluded only when that measurement is filtered. CFBD still receives only year/team/conference; `filters` records local values and `count` reflects matching rows. These are current/full-season records, not a cutoff-safe historical snapshot.

Portal `--name TEXT` searches combined first and last names with a trimmed, case-insensitive literal substring. Blank searches fail before a request; unavailable names do not match. It composes with all local filters without changing the year-only provider query, name fields, order, or precision; `filters.name` and `count` describe the result.

Use `fbs draft picks --year 2025 --name "smith"` to search provider player names by a trimmed, case-insensitive literal substring. Combine it with college or NFL team scopes, position, round, and overall-pick bounds. Blank searches fail before a request; unavailable names do not match. The provider query, name fields, order, IDs, and precision are unchanged; `filters.name` and `count` describe the local result.

Use `teams --name "state"` or `teams fbs --name "noles"` to discover teams by a trimmed, case-insensitive literal substring of any reported school, mascot, abbreviation, or alternate name. Combine the search with existing scopes and local filters. Blank searches fail before a request; unavailable labels do not match. The provider query, team order, IDs, and original labels stay unchanged; `filters.name` and `count` describe the result.

Use `venues --name "campbell"` to search provider venue names by a trimmed, case-insensitive literal substring. Combine it with city, state, dome, grass, or capacity filters. Blank searches fail before a request; unavailable names do not match. The single query-free `/venues` request, row order, IDs, and measurements remain unchanged. Read the applied search from `filters.name` and the matching total from `count`.

Use `ratings srs --year 2026 --min-rating 0 --max-rating 15` to select an inclusive cohort of provider SRS ratings; `ratings srs expanded` supports the same bounds plus its existing classification scope. Bounds accept finite signed numbers, reject reversed ranges before the single request, and preserve provider order, national rankings, and precision. A year or team is still required. Read the bounds from `filters` and the filtered total from `count`; local bounds never enter `query`.

Use `ratings fpi --year 2026 --min-fpi 0 --max-fpi 20` for inclusive local bounds on the reported top-level FPI rating. These finite signed bounds do not filter the nested FPI resume rank. A year or team remains required, and reversed ranges fail before a request. Missing ratings fail active bounds; provider order, nested metrics, and precision are retained. Bounds appear in `filters`, never the single provider `query`, and `count` reflects the filtered result.

Conference SP+ cohorts: `ratings sp conferences` accepts inclusive finite `--min-rating`/`--max-rating` bounds, including zero and negatives. Bounds stay local, compose with year/conference/classification, reject reversed ranges before requesting, and preserve provider order and precision. Read applied bounds from `filters` and the matching total from `count`.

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
