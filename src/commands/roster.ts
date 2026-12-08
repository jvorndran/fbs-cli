import type { Command } from "commander";

import {
  buildRosterQuery,
  type RosterQuery,
  validateRosterQuery,
} from "../cfbd/query-builders";
import type { CommandRuntime } from "../runtime";
import { runEndpoint } from "../runtime";
import { transformRoster } from "../transformers/roster.ts";
import { addClassificationOption, parseInteger, suppliedOptions } from "./options";
import {
  filterRows,
  localFilters,
  numberMatches,
  parseNonNegativeInteger,
  stringMatches,
  valueAt,
  validateOrderedRange,
} from "./local-filters";
import { asQueryRecord, withCommandContext } from "./shared";

export function registerRosterCommand(program: Command, runtime: CommandRuntime): void {
  const roster = program
    .command("roster")
    .description("Retrieve historical team rosters")
    .option("--year <number>", "Season year", parseInteger)
    .option("--team <name>", "Team name")
    .option("--name <text>", "Local filter: case-insensitive player name substring")
    .option("--position <value>", "Local filter: position")
    .option("--city <value>", "Local filter: exact hometown city (case-insensitive)")
    .option("--state <value>", "Local filter: hometown state")
    .option("--country <value>", "Local filter: hometown country")
    .option("--min-jersey <number>", "Local filter: minimum jersey number (inclusive)", parseNonNegativeInteger)
    .option("--max-jersey <number>", "Local filter: maximum jersey number (inclusive)", parseNonNegativeInteger)
    .option("--jersey <number>", "Local filter: jersey number", parseNonNegativeInteger)
    .option("--class-year <number>", "Local filter: class year", parseNonNegativeInteger)
    .option("--min-class-year <number>", "Local filter: minimum class year (inclusive)", parseNonNegativeInteger)
    .option("--max-class-year <number>", "Local filter: maximum class year (inclusive)", parseNonNegativeInteger)
    .option("--min-height <number>", "Local filter: minimum height in inches (inclusive)", parseNonNegativeInteger)
    .option("--max-height <number>", "Local filter: maximum height in inches (inclusive)", parseNonNegativeInteger)
    .option("--min-weight <number>", "Local filter: minimum weight in pounds (inclusive)", parseNonNegativeInteger)
    .option("--max-weight <number>", "Local filter: maximum weight in pounds (inclusive)", parseNonNegativeInteger);

  addClassificationOption(roster);
  roster
    .addHelpText(
      "after",
      "\nExamples:\n  fbs roster --year 2026 --team \"Florida State\"\n  fbs roster --classification fbs\n",
    )
    .action(async (_options: unknown, command: Command) => {
      const { name, position, city, state, country, jersey, minJersey, maxJersey, classYear, minClassYear, maxClassYear, minHeight, maxHeight, minWeight, maxWeight, ...options } = suppliedOptions<
        Partial<RosterQuery> & {
          name?: string;
          position?: string;
          city?: string;
          state?: string;
          country?: string;
          jersey?: number;
          minJersey?: number;
          maxJersey?: number;
          classYear?: number;
          minClassYear?: number;
          maxClassYear?: number;
          minHeight?: number;
          maxHeight?: number;
          minWeight?: number;
          maxWeight?: number;
        }
      >(command);
      const filters = localFilters({ name, position, city, state, country, jersey, minJersey, maxJersey, classYear, minClassYear, maxClassYear, minHeight, maxHeight, minWeight, maxWeight });
      const nameSearch = (filters?.name as string | undefined)?.toLowerCase();
      const rawQuery = buildRosterQuery(options);

      await withCommandContext("roster", rawQuery, async () => {
        validateOrderedRange(minJersey, maxJersey, "min-jersey", "max-jersey");
        validateOrderedRange(minClassYear, maxClassYear, "min-class-year", "max-class-year");
        validateOrderedRange(minHeight, maxHeight, "min-height", "max-height");
        validateOrderedRange(minWeight, maxWeight, "min-weight", "max-weight");
        const query = validateRosterQuery(rawQuery);
        await runEndpoint(runtime, {
          command: "roster",
          endpoint: "/roster",
          query: asQueryRecord(query),
          resultKey: "players",
          request: (api) => api.roster(query),
          transform: transformRoster,
          ...(filters === undefined ? {} : { filters }),
          filter: (rows) =>
            filterRows(
              rows,
              (row) =>
                (nameSearch === undefined ||
                  (typeof row.name === "string" && row.name.toLowerCase().includes(nameSearch))) &&
                stringMatches(valueAt(row, "position"), filters?.position as string | undefined) &&
                stringMatches(valueAt(row, "hometown.city"), filters?.city as string | undefined) &&
                stringMatches(valueAt(row, "hometown.state", "state"), filters?.state as string | undefined) &&
                stringMatches(valueAt(row, "hometown.country", "country"), filters?.country as string | undefined) &&
                numberMatches(valueAt(row, "jersey"), minJersey, maxJersey) &&
                (filters?.jersey === undefined || valueAt(row, "jersey") === filters.jersey) &&
                (filters?.classYear === undefined ||
                  valueAt(row, "class_year", "year") === filters.classYear) &&
                numberMatches(valueAt(row, "class_year", "year"), minClassYear, maxClassYear) &&
                numberMatches(valueAt(row, "height_inches"), minHeight, maxHeight) &&
                numberMatches(valueAt(row, "weight_lbs"), minWeight, maxWeight),
            ),
        });
      });
    })
    .allowExcessArguments(false);
}
