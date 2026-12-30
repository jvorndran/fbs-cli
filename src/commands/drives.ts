import type { Command } from "commander";

import {
  buildDrivesQuery,
  type DrivesQuery,
  validateDrivesQuery,
} from "../cfbd/query-builders";
import type { CommandRuntime } from "../runtime";
import { runEndpoint } from "../runtime";
import { transformDrives } from "../transformers/drives.ts";
import {
  addClassificationOption,
  addSeasonTypeOption,
  parseInteger,
  suppliedOptions,
} from "./options";
import {
  booleanMatches,
  filterRows,
  localFilters,
  numberMatches,
  parseBoolean,
  parseNumber,
  parseNonNegativeInteger,
  stringMatches,
  validateOrderedRange,
  valueAt,
} from "./local-filters";
import { asQueryRecord, withCommandContext } from "./shared";

export function registerDrivesCommand(program: Command, runtime: CommandRuntime): void {
  const drives = program
    .command("drives")
    .description("Retrieve historical drive data")
    .option("--year <number>", "Season year (required)", parseInteger)
    .option("--week <number>", "Week, including 0", parseInteger)
    .option("--team <name>", "Either participating team")
    .option("--offense <name>", "Offensive team")
    .option("--defense <name>", "Defensive team")
    .option("--conference <value>", "Either participating conference")
    .option("--offense-conference <value>", "Offensive conference")
    .option("--defense-conference <value>", "Defensive conference");

  drives
    .option("--result <value>", "Local filter: drive result")
    .option("--scoring <boolean>", "Local filter: scoring drives", parseBoolean)
    .option("--min-yards <number>", "Local filter: minimum reported drive yards (inclusive)", parseNumber)
    .option("--max-yards <number>", "Local filter: maximum reported drive yards (inclusive)", parseNumber)
    .option("--min-plays <number>", "Local filter: minimum reported drive plays (inclusive)", parseNonNegativeInteger)
    .option("--max-plays <number>", "Local filter: maximum reported drive plays (inclusive)", parseNonNegativeInteger);

  addSeasonTypeOption(drives);
  addClassificationOption(drives);
  drives
    .addHelpText(
      "after",
      "\nExamples:\n  fbs drives --year 2026 --team \"Florida State\" --week 1\n  fbs drives --year 2026 --offense \"Florida State\" --defense Miami\n",
    )
    .action(async (_options: unknown, command: Command) => {
      const { result, scoring, minYards, maxYards, minPlays, maxPlays, ...options } = suppliedOptions<
        Partial<DrivesQuery> & {
          result?: string; scoring?: boolean; minYards?: number; maxYards?: number;
          minPlays?: number; maxPlays?: number;
        }
      >(command);
      validateOrderedRange(minYards, maxYards, "min-yards", "max-yards");
      validateOrderedRange(minPlays, maxPlays, "min-plays", "max-plays");
      const filters = localFilters({ result, scoring, minYards, maxYards, minPlays, maxPlays });
      const rawQuery = buildDrivesQuery(options);

      await withCommandContext("drives", rawQuery, async () => {
        const query = validateDrivesQuery(rawQuery);
        await runEndpoint(runtime, {
          command: "drives",
          endpoint: "/drives",
          query: asQueryRecord(query),
          resultKey: "drives",
          request: (api) => api.drives(query),
          transform: transformDrives,
          ...(filters === undefined ? {} : { filters }),
          filter: (rows) =>
            filterRows(
              rows,
              (row) =>
                stringMatches(valueAt(row, "result"), filters?.result as string | undefined) &&
                booleanMatches(valueAt(row, "scoring"), filters?.scoring as boolean | undefined) &&
                numberMatches(valueAt(row, "yards"), minYards, maxYards) &&
                numberMatches(valueAt(row, "plays"), minPlays, maxPlays),
            ),
        });
      });
    })
    .allowExcessArguments(false);
}
