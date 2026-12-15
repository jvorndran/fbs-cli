import { expect, spyOn, test } from "bun:test";
import { parse } from "yaml";
import type { CfbdApi } from "../src/cfbd/api";
import { runCli } from "../src/index";

const rows = [
  { id: 1, name: "East", countryCode: "US", timezone: "America/New_York", city: "Miami" },
  { id: 2, name: "West", countryCode: "US", timezone: "America/Los_Angeles" },
  { id: 3, name: "Canada", countryCode: "CA", timezone: "America/New_York" },
  { id: 4, countryCode: null, timezone: null }, { id: 5 },
];
async function invoke(flags: string[]) {
  const calls: unknown[][] = [];
  const api = { async venues(...args: unknown[]) { calls.push(args); return rows; } } as unknown as CfbdApi;
  let stdout = "", stderr = "";
  const exitCode = await runCli(["venues", ...flags], {
    api, environment: {}, io: { stdout: v => { stdout += v; }, stderr: v => { stderr += v; } },
  });
  return { exitCode, stdout, stderr, calls };
}
for (const [flags, ids] of [
  [["--country-code", " us "], [1, 2]],
  [["--timezone", " america/new_york "], [1, 3]],
  [["--country-code=us", "--timezone=America/New_York"], [1]],
  [["--country-code=U"], []], [["--timezone=America"], []],
  [["--country-code=.*"], []], [[], [1, 2, 3, 4, 5]],
  [["--country-code=U.S."], []],
  [["--timezone=AMERICA/NEW_YORK"], [1, 3]],
  [["--timezone=America/NewYork"], []],
] as [string[], number[]][]) {
  test(`venue geography ${flags.join(" ")} preserves provider values and order`, async () => {
    const r = await invoke(flags);
    expect(r.exitCode).toBe(0); expect(r.stderr).toBe(""); expect(r.calls).toEqual([[]]);
    const d = parse(r.stdout);
    expect(d.query).toEqual({}); expect(d.count).toBe(ids.length);
    expect(d.venues.map((v: {id: number}) => v.id)).toEqual(ids);
    if (!flags.length) expect(d.filters).toBeUndefined();
    if (flags[0] === "--country-code") expect(d.filters).toEqual({ country_code: "us" });
    if (flags[0] === "--timezone") expect(d.filters).toEqual({ timezone: "america/new_york" });
    if (ids.includes(1)) expect(d.venues[0]).toEqual({id: 1, name: "East", city: "Miami",
      country_code: "US", timezone: "America/New_York"});
  });
}
test("venue geography intersects ID and other local filters", async () => {
  const r = await invoke(["--id=1", "--country-code=us", "--timezone=America/New_York", "--city=miami", "--name=east"]);
  expect(r.exitCode).toBe(0); expect(parse(r.stdout).count).toBe(1);
  expect(parse((await invoke(["--id=2", "--timezone=America/New_York"])).stdout).count).toBe(0);
  expect(rows[3]!.timezone).toBeNull();
});
for (const flag of ["--country-code", "--timezone"]) {
  test(`blank ${flag} fails before a request`, async () => {
    const r = await invoke([flag, " \t "]);
    expect(r.exitCode).toBe(2); expect(r.stdout).toBe(""); expect(r.calls).toEqual([]);
    expect(parse(r.stderr).error.code).toBe("invalid_query");
  });
}
test("venue geography help stays offline", async () => {
  const r = await invoke(["--help"]);
  expect(r.stdout).toContain("--country-code"); expect(r.stdout).toContain("--timezone");
  expect(r.calls).toEqual([]);
});

for (const locale of ["tr-TR", "th-TH"]) {
  test(`venue identifiers remain exact and case insensitive with ${locale} collation`, async () => {
    const collator = new Intl.Collator(locale, { sensitivity: "accent" });
    const compare = spyOn(String.prototype, "localeCompare").mockImplementation(
      function (this: string, other: string) { return collator.compare(String(this), other); },
    );
    try {
      const timezone = await invoke(["--timezone=AMERICA/NEW_YORK"]);
      expect(timezone.exitCode).toBe(0);
      expect(parse(timezone.stdout).venues.map((v: {id: number}) => v.id)).toEqual([1, 3]);
      const country = await invoke(["--country-code=U.S."]);
      expect(country.exitCode).toBe(0);
      expect(parse(country.stdout).count).toBe(0);
    } finally {
      compare.mockRestore();
    }
  });
}
