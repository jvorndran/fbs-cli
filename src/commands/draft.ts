import type { Command } from "commander";

import {
  buildDraftPicksQuery,
  type DraftPicksQuery,
  validateDraftPicksQuery,
} from "../cfbd/query-builders-analytics";
import { QueryValidationError } from "../errors";
import type { CommandRuntime } from "../runtime";
import { runEndpoint } from "../runtime";
import {
  transformDraftPicks,
  transformDraftPositions,
  transformDraftTeams,
} from "../transformers/analytics-draft";
import { asAnalyticsApi } from "./analytics-shared";
import {
  filterRows,
  localFilters,
  numberMatches,
  parseNonNegativeInteger,
  parseNumber,
  stringMatches,
  validateOrderedRange,
  valueAt,
} from "./local-filters";
import { parseInteger, suppliedOptions } from "./options";
import { asQueryRecord, withCommandContext } from "./shared";

function registerTeams(draft: Command, runtime: CommandRuntime): void {
  draft
    .command("teams")
    .description("Retrieve NFL draft teams")
    .option("--name <text>", "Local filter: case-insensitive name substring")
    .option("--location <name>", "Local filter: exact case-insensitive location")
    .addHelpText("after", "\nAll filters are local and combine after one /draft/teams request. Name searches displayName, nickname and location.\n\nExample:\n  fbs draft teams --location \"New York\"\n")
    .action(async (_options: unknown, command: Command) => {
      const filters = localFilters(suppliedOptions<{ name?: string; location?: string }>(command));
      const nameSearch = (filters?.name as string | undefined)?.toLowerCase();
      const query = {};
      await withCommandContext("draft teams", query, async () => {
        await runEndpoint(runtime, {
          command: "draft teams",
          endpoint: "/draft/teams",
          query,
          resultKey: "draft_teams",
          request: (api) => asAnalyticsApi(api).draftTeams(),
          transform: transformDraftTeams,
          ...(filters === undefined ? {} : { filters }),
          filter: (rows) => filterRows(rows, (row) =>
            stringMatches(valueAt(row, "location"), filters?.location as string | undefined) &&
            (nameSearch === undefined || [row.display_name, row.nickname, row.location].some(
              value => typeof value === "string" && value.toLowerCase().includes(nameSearch),
            )),
          ),
        });
      });
    })
    .allowExcessArguments(false);
}

function registerPositions(draft: Command, runtime: CommandRuntime): void {
  draft
    .command("positions")
    .description("Retrieve NFL draft position categories")
    .option("--name <text>", "Local filter: case-insensitive literal position name substring")
    .option("--abbreviation <value>", "Local filter: exact case-insensitive position abbreviation")
    .addHelpText("after", "\nAll filters are local and combine after one /draft/positions request.\n\nExamples:\n  fbs draft positions\n  fbs draft positions --name back\n")
    .action(async (_options: unknown, command: Command) => {
      const filters = localFilters(suppliedOptions<{ name?: string; abbreviation?: string }>(command));
      const nameSearch = (filters?.name as string | undefined)?.toLowerCase();
      const query = {};
      await withCommandContext("draft positions", query, async () => {
        await runEndpoint(runtime, {
          command: "draft positions",
          endpoint: "/draft/positions",
          query,
          resultKey: "draft_positions",
          request: (api) => asAnalyticsApi(api).draftPositions(),
          transform: transformDraftPositions,
          ...(filters === undefined ? {} : { filters }),
          filter: (rows) => filterRows(rows, (row) =>
            stringMatches(row.abbreviation, filters?.abbreviation as string | undefined) &&
            (nameSearch === undefined ||
              (typeof row.name === "string" && row.name.toLowerCase().includes(nameSearch))),
          ),
        });
      });
    })
    .allowExcessArguments(false);
}

function registerPicks(draft: Command, runtime: CommandRuntime): void {
  const picks = draft
    .command("picks")
    .description("Retrieve historical NFL draft picks")
    .option("--min-pre-draft-ranking <number>", "Local filter: minimum pre-draft ranking (inclusive)", parseNonNegativeInteger)
    .option("--max-pre-draft-ranking <number>", "Local filter: maximum pre-draft ranking (inclusive)", parseNonNegativeInteger)
    .option("--min-pre-draft-position-ranking <number>", "Local filter: minimum pre-draft position ranking (inclusive)", parseNonNegativeInteger)
    .option("--max-pre-draft-position-ranking <number>", "Local filter: maximum pre-draft position ranking (inclusive)", parseNonNegativeInteger)
    .option("--min-pre-draft-grade <number>", "Local filter: minimum pre-draft grade (inclusive)", parseNumber)
    .option("--max-pre-draft-grade <number>", "Local filter: maximum pre-draft grade (inclusive)", parseNumber)
    .option("--min-height <number>", "Local filter: minimum provider height (inclusive)", parseNumber)
    .option("--max-height <number>", "Local filter: maximum provider height (inclusive)", parseNumber)
    .option("--min-weight <number>", "Local filter: minimum provider weight (inclusive)", parseNumber)
    .option("--max-weight <number>", "Local filter: maximum provider weight (inclusive)", parseNumber)
    .option("--name <text>", "Local filter: case-insensitive player name substring")
    .option("--conference <value>", "College conference")
    .option("--position <value>", "Position category")
    .option("--school <name>", "College team")
    .option("--team <name>", "NFL team")
    .option("--year <number>", "Draft year", parseInteger)
    .option("--round <number>", "Local filter: draft round", parseNonNegativeInteger)
    .option("--min-overall <number>", "Local filter: minimum overall pick", parseNonNegativeInteger)
    .option("--max-overall <number>", "Local filter: maximum overall pick", parseNonNegativeInteger);
  picks
    .addHelpText(
      "after",
      "\nAll filters are optional.\n\nExamples:\n  fbs draft picks --year 2025\n  fbs draft picks --school \"Florida State\" --position QB\n",
    )
    .action(async (_options: unknown, command: Command) => {
      const { name, round, minOverall, maxOverall, minHeight, maxHeight, minWeight, maxWeight,
        minPreDraftGrade, maxPreDraftGrade, minPreDraftRanking, maxPreDraftRanking,
        minPreDraftPositionRanking, maxPreDraftPositionRanking, ...options } = suppliedOptions<
        Partial<DraftPicksQuery> & {
          name?: string;
          round?: number;
          minOverall?: number;
          maxOverall?: number;
          minHeight?: number;
          maxHeight?: number;
          minWeight?: number;
          maxWeight?: number;
          minPreDraftRanking?: number;
          maxPreDraftRanking?: number;
          minPreDraftPositionRanking?: number;
          maxPreDraftPositionRanking?: number;
          minPreDraftGrade?: number;
          maxPreDraftGrade?: number;
        }
      >(command);
      validateOrderedRange(minOverall, maxOverall, "min-overall", "max-overall");
      const filters = localFilters({ name, round, minOverall, maxOverall,
        minHeight, maxHeight, minWeight, maxWeight, minPreDraftGrade, maxPreDraftGrade, minPreDraftRanking, maxPreDraftRanking,
        minPreDraftPositionRanking, maxPreDraftPositionRanking });
      const nameSearch = (filters?.name as string | undefined)?.toLowerCase();
      const rawQuery = buildDraftPicksQuery(options);
      await withCommandContext("draft picks", rawQuery, async () => {
        if ([minHeight, maxHeight, minWeight, maxWeight].some(value => value !== undefined && value < 0)) {
          throw new QueryValidationError("Height and weight bounds must be non-negative.");
        }
        validateOrderedRange(minHeight, maxHeight, "min-height", "max-height");
        validateOrderedRange(minWeight, maxWeight, "min-weight", "max-weight");
        validateOrderedRange(minPreDraftGrade, maxPreDraftGrade, "min-pre-draft-grade", "max-pre-draft-grade");
        validateOrderedRange(minPreDraftRanking, maxPreDraftRanking, "min-pre-draft-ranking", "max-pre-draft-ranking");
        validateOrderedRange(minPreDraftPositionRanking, maxPreDraftPositionRanking, "min-pre-draft-position-ranking", "max-pre-draft-position-ranking");
        const query = validateDraftPicksQuery(rawQuery);
        await runEndpoint(runtime, {
          command: "draft picks",
          endpoint: "/draft/picks",
          query: asQueryRecord(query),
          resultKey: "draft_picks",
          request: (api) => asAnalyticsApi(api).draftPicks(query),
          transform: transformDraftPicks,
          ...(filters === undefined ? {} : { filters }),
          filter: (rows) =>
            filterRows(
              rows,
              (row) =>
                (nameSearch === undefined ||
                  (typeof row.name === "string" && row.name.toLowerCase().includes(nameSearch))) &&
                (filters?.round === undefined || valueAt(row, "round") === filters.round) &&
                numberMatches(valueAt(row, "height"), minHeight, maxHeight) &&
                numberMatches(valueAt(row, "weight"), minWeight, maxWeight) &&
                numberMatches(valueAt(row, "pre_draft_ranking"), minPreDraftRanking, maxPreDraftRanking) &&
                numberMatches(valueAt(row, "pre_draft_position_ranking"), minPreDraftPositionRanking, maxPreDraftPositionRanking) &&
                numberMatches(valueAt(row, "pre_draft_grade"), minPreDraftGrade, maxPreDraftGrade) &&
                numberMatches(
                  valueAt(row, "overall"),
                  filters?.minOverall as number | undefined,
                  filters?.maxOverall as number | undefined,
                ),
            ),
        });
      });
    })
    .allowExcessArguments(false);
}

export function registerDraftCommand(program: Command, runtime: CommandRuntime): void {
  const draft = program.command("draft").description("Retrieve historical NFL draft data");
  draft.action((_options: unknown, command: Command) => command.outputHelp());
  registerTeams(draft, runtime);
  registerPositions(draft, runtime);
  registerPicks(draft, runtime);
}
