import type { Command } from "commander";

import { asReferenceCfbdApi } from "../cfbd/api-reference";
import {
  buildCalendarQuery,
  buildNoQuery,
  buildRecordsQuery,
  buildScoreboardQuery,
  buildTalentQuery,
  type CalendarQuery,
  type RecordsQuery,
  type ScoreboardQuery,
  type TalentQuery,
  validateCalendarQuery,
  validateNoQuery,
  validateRecordsQuery,
  validateScoreboardQuery,
  validateTalentQuery,
} from "../cfbd/query-builders-reference";
import { QueryValidationError } from "../errors";
import type { CommandRuntime } from "../runtime";
import { runEndpoint } from "../runtime";
import {
  transformCalendar,
  transformConferences,
  transformRecords,
  transformScoreboard,
  transformTalent,
  transformVenues,
} from "../transformers/reference-endpoints.ts";
import { addClassificationOption, addSeasonTypeOption, parseInteger, suppliedOptions } from "./options";
import {
  booleanMatches,
  filterRows,
  localFilters,
  numberMatches,
  parseBoolean,
  parseDate,
  parseNonNegativeInteger,
  parseNumber,
  stringMatches,
  validateOrderedRange,
  validateDateRange,
  valueAt,
} from "./local-filters";
import { asQueryRecord, withCommandContext } from "./shared";

function registerConferencesCommand(program: Command, runtime: CommandRuntime): void {
  const conferences = program
    .command("conferences")
    .description("List college football conferences")
    .option("--id <number>", "Local filter: exact conference ID (non-negative safe integer)", parseNonNegativeInteger)
    .option("--name <text>", "Local filter: case-insensitive literal substring in full or short name")
    .option("--abbreviation <value>", "Local filter: exact conference abbreviation (case-insensitive)");
  addClassificationOption(conferences);
  conferences
    .addHelpText("after", "\nAll filters are local; one query-free GET retrieves the conference list.\n\nExamples:\n  fbs conferences\n  fbs conferences --classification fbs --name coast\n")
    .action(async (_options: unknown, command: Command) => {
      const filters = localFilters(suppliedOptions<{
        id?: number; name?: string; abbreviation?: string; classification?: string;
      }>(command));
      const nameSearch = (filters?.name as string | undefined)?.toLowerCase();
      const rawQuery = buildNoQuery();

      await withCommandContext("conferences", rawQuery, async () => {
        const query = validateNoQuery(rawQuery);
        await runEndpoint(runtime, {
          command: "conferences",
          endpoint: "/conferences",
          query: asQueryRecord(query),
          resultKey: "conferences",
          request: (api) => asReferenceCfbdApi(api).conferences(),
          transform: transformConferences,
          ...(filters === undefined ? {} : { filters }),
          filter: (rows) => filterRows(rows, (row) =>
            (filters?.id === undefined || row.id === filters.id) &&
            (nameSearch === undefined || [row.name, row.short_name].some(value =>
              typeof value === "string" && value.toLowerCase().includes(nameSearch))) &&
            stringMatches(row.abbreviation, filters?.abbreviation as string | undefined) &&
            stringMatches(row.classification, filters?.classification as string | undefined)),
        });
      });
    });

  conferences.allowExcessArguments(false);
}

function registerTalentCommand(program: Command, runtime: CommandRuntime): void {
  const talent = program
    .command("talent")
    .description("Retrieve team talent composite ratings")
    .option("--year <number>", "Season year (required)", parseInteger)
    .option("--team <name>", "Local filter: exact team name (case-insensitive)")
    .option("--min-talent <number>", "Local filter: minimum talent score (inclusive)", parseNumber)
    .option("--max-talent <number>", "Local filter: maximum talent score (inclusive)", parseNumber)
    .addHelpText("after", "\nExample:\n  fbs talent --year 2026\n")
    .action(async (_options: unknown, command: Command) => {
      const { team, minTalent, maxTalent, ...options } = suppliedOptions<
        Partial<TalentQuery> & { team?: string; minTalent?: number; maxTalent?: number }
      >(command);
      const filters = localFilters({ team, minTalent, maxTalent });
      const rawQuery = buildTalentQuery(options);

      await withCommandContext("talent", rawQuery, async () => {
        validateOrderedRange(minTalent, maxTalent, "min-talent", "max-talent");
        const query = validateTalentQuery(rawQuery);
        await runEndpoint(runtime, {
          command: "talent",
          endpoint: "/talent",
          query: asQueryRecord(query),
          resultKey: "talent",
          request: (api) => asReferenceCfbdApi(api).talent(query),
          transform: transformTalent,
          ...(filters === undefined ? {} : { filters }),
          filter: (rows) =>
            filterRows(
              rows,
              (row) =>
                stringMatches(valueAt(row, "team"), filters?.team as string | undefined) &&
                numberMatches(valueAt(row, "talent"), minTalent, maxTalent),
            ),
        });
      });
    });

  talent.allowExcessArguments(false);
}

function decimalElevation(value: unknown): number | undefined {
  if (typeof value !== "string" || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/u.test(value.trim())) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function registerVenuesCommand(program: Command, runtime: CommandRuntime): void {
  const venues = program
    .command("venues")
    .description("List college football venues")
    .option("--id <number>", "Local filter: exact venue ID (non-negative safe integer)", parseNonNegativeInteger)
    .option("--min-latitude <number>", "Local filter: minimum latitude (-90 to 90, inclusive)", parseNumber)
    .option("--max-latitude <number>", "Local filter: maximum latitude (-90 to 90, inclusive)", parseNumber)
    .option("--min-longitude <number>", "Local filter: minimum longitude (-180 to 180, inclusive)", parseNumber)
    .option("--max-longitude <number>", "Local filter: maximum longitude (-180 to 180, inclusive)", parseNumber)
    .option("--name <text>", "Local filter: case-insensitive venue name substring")
    .option("--city <value>", "Local filter: city")
    .option("--state <value>", "Local filter: state")
    .option("--country-code <value>", "Local filter: exact case-insensitive provider country code")
    .option("--timezone <value>", "Local filter: exact case-insensitive provider timezone")
    .option("--dome <boolean>", "Local filter: dome", parseBoolean)
    .option("--grass <boolean>", "Local filter: grass", parseBoolean)
    .option("--min-elevation <number>", "Local filter: minimum reported elevation (inclusive, provider units)", parseNumber)
    .option("--max-elevation <number>", "Local filter: maximum reported elevation (inclusive, provider units)", parseNumber)
    .option("--min-construction-year <number>", "Local filter: minimum construction year (inclusive)", parseNonNegativeInteger)
    .option("--max-construction-year <number>", "Local filter: maximum construction year (inclusive)", parseNonNegativeInteger)
    .option("--min-capacity <number>", "Local filter: minimum seating capacity (inclusive)", parseNonNegativeInteger)
    .option("--max-capacity <number>", "Local filter: maximum seating capacity (inclusive)", parseNonNegativeInteger)
    .addHelpText("after", "\nExample:\n  fbs venues\n")
    .action(async (_options: unknown, command: Command) => {
      const options = suppliedOptions<{
        id?: number;
        minLatitude?: number;
        maxLatitude?: number;
        minLongitude?: number;
        maxLongitude?: number;
        name?: string;
        city?: string;
        state?: string;
        countryCode?: string;
        timezone?: string;
        dome?: boolean;
        grass?: boolean;
        minElevation?: number;
        maxElevation?: number;
        minConstructionYear?: number;
        maxConstructionYear?: number;
        minCapacity?: number;
        maxCapacity?: number;
      }>(command);
      const filters = localFilters(options);
      const nameSearch = (filters?.name as string | undefined)?.toLowerCase();
      const countryCode = (filters?.countryCode as string | undefined)?.toLowerCase();
      const timezone = (filters?.timezone as string | undefined)?.toLowerCase();
      const rawQuery = buildNoQuery();

      await withCommandContext("venues", rawQuery, async () => {
        for (const [minimum, maximum, limit, axis] of [
          [options.minLatitude, options.maxLatitude, 90, "latitude"],
          [options.minLongitude, options.maxLongitude, 180, "longitude"],
        ] as const) {
          if ([minimum, maximum].some(value => value !== undefined && (value < -limit || value > limit))) {
            throw new QueryValidationError(`${axis} bounds must be between ${-limit} and ${limit}.`);
          }
          validateOrderedRange(minimum, maximum, `min-${axis}`, `max-${axis}`);
        }
        validateOrderedRange(options.minElevation, options.maxElevation, "min-elevation", "max-elevation");
        validateOrderedRange(options.minConstructionYear, options.maxConstructionYear, "min-construction-year", "max-construction-year");
        validateOrderedRange(options.minCapacity, options.maxCapacity, "min-capacity", "max-capacity");
        const query = validateNoQuery(rawQuery);
        await runEndpoint(runtime, {
          command: "venues",
          endpoint: "/venues",
          query: asQueryRecord(query),
          resultKey: "venues",
          request: (api) => asReferenceCfbdApi(api).venues(),
          transform: transformVenues,
          ...(filters === undefined ? {} : { filters }),
          filter: (rows) =>
            filterRows(
              rows,
              (row) =>
                (filters?.id === undefined || row.id === filters.id) &&
                (nameSearch === undefined ||
                  (typeof row.name === "string" && row.name.toLowerCase().includes(nameSearch))) &&
                stringMatches(valueAt(row, "city"), filters?.city as string | undefined) &&
                stringMatches(valueAt(row, "state"), filters?.state as string | undefined) &&
                (countryCode === undefined ||
                  (typeof row.country_code === "string" && row.country_code.toLowerCase() === countryCode)) &&
                (timezone === undefined ||
                  (typeof row.timezone === "string" && row.timezone.toLowerCase() === timezone)) &&
                booleanMatches(valueAt(row, "dome"), filters?.dome as boolean | undefined) &&
                booleanMatches(valueAt(row, "grass"), filters?.grass as boolean | undefined) &&
                numberMatches(valueAt(row, "latitude"), options.minLatitude, options.maxLatitude) &&
                numberMatches(valueAt(row, "longitude"), options.minLongitude, options.maxLongitude) &&
                numberMatches(decimalElevation(row.elevation), options.minElevation, options.maxElevation) &&
                numberMatches(valueAt(row, "construction_year"), options.minConstructionYear, options.maxConstructionYear) &&
                numberMatches(valueAt(row, "capacity"), options.minCapacity, options.maxCapacity),
            ),
        });
      });
    });

  venues.allowExcessArguments(false);
}

function registerRecordsCommand(program: Command, runtime: CommandRuntime): void {
  const records = program
    .command("records")
    .description("Retrieve team season records")
    .option("--year <number>", "Season year", parseInteger)
    .option("--team <name>", "Team name")
    .option("--conference <value>", "Conference abbreviation")
    .option("--min-wins <number>", "Local filter: minimum total-record wins (inclusive)", parseNonNegativeInteger)
    .option("--max-wins <number>", "Local filter: maximum total-record wins (inclusive)", parseNonNegativeInteger)
    .option("--min-losses <number>", "Local filter: minimum total-record losses (inclusive)", parseNonNegativeInteger)
    .option("--max-losses <number>", "Local filter: maximum total-record losses (inclusive)", parseNonNegativeInteger)
    .addHelpText(
      "after",
      "\nSupply --year or --team.\n\nExamples:\n  fbs records --year 2026\n  fbs records --team \"Florida State\"\n",
    )
    .action(async (_options: unknown, command: Command) => {
      const { minWins, maxWins, minLosses, maxLosses, ...options } = suppliedOptions<
        Partial<RecordsQuery> & {
          minWins?: number; maxWins?: number; minLosses?: number; maxLosses?: number;
        }
      >(command);
      const filters = localFilters({ minWins, maxWins, minLosses, maxLosses });
      const rawQuery = buildRecordsQuery(options);

      await withCommandContext("records", rawQuery, async () => {
        validateOrderedRange(minWins, maxWins, "min-wins", "max-wins");
        validateOrderedRange(minLosses, maxLosses, "min-losses", "max-losses");
        const query = validateRecordsQuery(rawQuery);
        await runEndpoint(runtime, {
          command: "records",
          endpoint: "/records",
          query: asQueryRecord(query),
          resultKey: "records",
          request: (api) => asReferenceCfbdApi(api).records(query),
          transform: transformRecords,
          ...(filters === undefined ? {} : { filters }),
          filter: (rows) => filterRows(rows, (row) =>
            numberMatches(valueAt(row, "total.wins"), minWins, maxWins) &&
            numberMatches(valueAt(row, "total.losses"), minLosses, maxLosses)),
        });
      });
    });

  records.allowExcessArguments(false);
}

function registerCalendarCommand(program: Command, runtime: CommandRuntime): void {
  const calendar = program
    .command("calendar")
    .description("Retrieve the season week calendar")
    .option("--year <number>", "Season year (required)", parseInteger)
    .option("--from-date <date>", "Local filter: week start date on or after YYYY-MM-DD (reported date, inclusive)", parseDate)
    .option("--to-date <date>", "Local filter: week start date on or before YYYY-MM-DD (reported date, inclusive)", parseDate)
    .option("--min-week <number>", "Local filter: minimum week (inclusive)", parseNonNegativeInteger)
    .option("--max-week <number>", "Local filter: maximum week (inclusive)", parseNonNegativeInteger);
  addSeasonTypeOption(calendar);
  calendar
    .addHelpText("after", "\nSeason type is a local exact match to the provider row, including both; it does not expand into multiple types. Only year enters the request.\n\nExample:\n  fbs calendar --year 2026 --season-type regular\n")
    .action(async (_options: unknown, command: Command) => {
      const { minWeek, maxWeek, seasonType, fromDate, toDate, ...options } = suppliedOptions<
        Partial<CalendarQuery> & { minWeek?: number; maxWeek?: number; seasonType?: string; fromDate?: string; toDate?: string }
      >(command);
      const filters = localFilters({ seasonType, minWeek, maxWeek, fromDate, toDate });
      const rawQuery = buildCalendarQuery(options);

      await withCommandContext("calendar", rawQuery, async () => {
        validateDateRange(fromDate, toDate);
        validateOrderedRange(minWeek, maxWeek, "min-week", "max-week");
        const query = validateCalendarQuery(rawQuery);
        await runEndpoint(runtime, {
          command: "calendar",
          endpoint: "/calendar",
          query: asQueryRecord(query),
          resultKey: "calendar",
          request: (api) => asReferenceCfbdApi(api).calendar(query),
          transform: transformCalendar,
          ...(filters === undefined ? {} : { filters }),
          filter: (rows) =>
            filterRows(rows, (row) => {
              const startDate = valueAt(row, "start_date");
              const date = typeof startDate === "string" && /^\d{4}-\d{2}-\d{2}(?:T|$)/u.test(startDate)
                ? startDate.slice(0, 10) : undefined;
              return numberMatches(valueAt(row, "week"), minWeek, maxWeek) &&
                stringMatches(valueAt(row, "season_type"), seasonType) &&
                (fromDate === undefined || (date !== undefined && date >= fromDate)) &&
                (toDate === undefined || (date !== undefined && date <= toDate));
            }),
        });
      });
    });

  calendar.allowExcessArguments(false);
}

function registerScoreboardCommand(program: Command, runtime: CommandRuntime): void {
  const scoreboard = program
    .command("scoreboard")
    .description("Retrieve the current college football scoreboard")
    .option("--min-home-points <number>", "Local filter: minimum reported home points (inclusive)", parseNonNegativeInteger)
    .option("--max-home-points <number>", "Local filter: maximum reported home points (inclusive)", parseNonNegativeInteger)
    .option("--min-away-points <number>", "Local filter: minimum reported away points (inclusive)", parseNonNegativeInteger)
    .option("--max-away-points <number>", "Local filter: maximum reported away points (inclusive)", parseNonNegativeInteger)
    .option("--min-period <number>", "Local filter: minimum reported period (inclusive, non-negative safe integer)", parseNonNegativeInteger)
    .option("--max-period <number>", "Local filter: maximum reported period (inclusive, non-negative safe integer)", parseNonNegativeInteger)
    .option("--from-date <date>", "Local filter: reported start date on or after YYYY-MM-DD (inclusive)", parseDate)
    .option("--to-date <date>", "Local filter: reported start date on or before YYYY-MM-DD (inclusive)", parseDate)
    .option("--team-id <number>", "Local filter: exact home or away team ID (non-negative safe integer)", parseNonNegativeInteger)
    .option("--neutral-site <boolean>", "Local filter: reported neutral-site flag", parseBoolean)
    .option("--conference-game <boolean>", "Local filter: reported conference-game flag", parseBoolean)
    .option("--id <number>", "Local filter: exact game ID (non-negative safe integer)", parseNonNegativeInteger)
    .option("--conference <value>", "Conference abbreviation")
    .option("--team <name>", "Local filter: participating team")
    .option("--status <value>", "Local filter: game status")
    .option("--venue <value>", "Local filter: venue name");

  addClassificationOption(scoreboard);
  scoreboard
    .addHelpText(
      "after",
      "\nThis endpoint may require an eligible CFBD subscription tier.\n\nExamples:\n  fbs scoreboard\n  fbs scoreboard --classification fbs --conference ACC\n",
    )
    .action(async (_options: unknown, command: Command) => {
      const { id, teamId, team, status, venue, neutralSite, conferenceGame, fromDate, toDate, minPeriod, maxPeriod, minHomePoints, maxHomePoints, minAwayPoints, maxAwayPoints, ...options } = suppliedOptions<
        Partial<ScoreboardQuery> & { id?: number; teamId?: number; team?: string; status?: string; venue?: string; neutralSite?: boolean; conferenceGame?: boolean; fromDate?: string; toDate?: string; minPeriod?: number; maxPeriod?: number; minHomePoints?: number; maxHomePoints?: number; minAwayPoints?: number; maxAwayPoints?: number }
      >(command);
      const filters = localFilters({ id, teamId, team, status, venue, neutralSite, conferenceGame, fromDate, toDate, minPeriod, maxPeriod, minHomePoints, maxHomePoints, minAwayPoints, maxAwayPoints });
      const rawQuery = buildScoreboardQuery(options);

      await withCommandContext("scoreboard", rawQuery, async () => {
        validateDateRange(fromDate, toDate);
        validateOrderedRange(minHomePoints, maxHomePoints, "min-home-points", "max-home-points");
        validateOrderedRange(minAwayPoints, maxAwayPoints, "min-away-points", "max-away-points");
        validateOrderedRange(minPeriod, maxPeriod, "min-period", "max-period");
        const query = validateScoreboardQuery(rawQuery);
        await runEndpoint(runtime, {
          command: "scoreboard",
          endpoint: "/scoreboard",
          query: asQueryRecord(query),
          resultKey: "scoreboard",
          request: (api) => asReferenceCfbdApi(api).scoreboard(query),
          transform: transformScoreboard,
          ...(filters === undefined ? {} : { filters }),
          filter: (rows) =>
            filterRows(
              rows,
              (row) => {
                const startDate = row.start_date;
                const date = typeof startDate === "string" && /^\d{4}-\d{2}-\d{2}(?:T|$)/u.test(startDate)
                  ? startDate.slice(0, 10) : undefined;
                return (fromDate === undefined || (date !== undefined && date >= fromDate)) &&
                  (toDate === undefined || (date !== undefined && date <= toDate)) &&
                  (id === undefined || row.id === id) &&
                  (teamId === undefined || valueAt(row, "home.id") === teamId || valueAt(row, "away.id") === teamId) &&
                  booleanMatches(row.neutral_site, neutralSite) &&
                  booleanMatches(row.conference_game, conferenceGame) &&
                  numberMatches(row.period, minPeriod, maxPeriod) &&
                  numberMatches(valueAt(row, "home.points"), minHomePoints, maxHomePoints) &&
                  numberMatches(valueAt(row, "away.points"), minAwayPoints, maxAwayPoints) &&
                  (filters?.team === undefined ||
                    stringMatches(valueAt(row, "home.team"), filters.team as string) ||
                    stringMatches(valueAt(row, "away.team"), filters.team as string)) &&
                  stringMatches(valueAt(row, "status"), filters?.status as string | undefined) &&
                  stringMatches(valueAt(row, "venue.name", "venue"), filters?.venue as string | undefined);
              },
            ),
        });
      });
    })
    .allowExcessArguments(false);
}

export function registerReferenceCommands(
  program: Command,
  runtime: CommandRuntime,
): void {
  registerConferencesCommand(program, runtime);
  registerTalentCommand(program, runtime);
  registerVenuesCommand(program, runtime);
  registerRecordsCommand(program, runtime);
  registerCalendarCommand(program, runtime);
  registerScoreboardCommand(program, runtime);
}
