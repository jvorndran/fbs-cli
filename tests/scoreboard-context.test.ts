import { expect, test } from 'bun:test';
import { parse } from 'yaml';
import type { CfbdApi } from '../src/cfbd/api';
import { runCli } from '../src/index';

const rows = [
  {id: 1, neutralSite: false, conferenceGame: true},
  {id: 2, neutralSite: true, conferenceGame: false},
  {id: 3, neutralSite: false, conferenceGame: false},
  {id: 4, neutralSite: null, conferenceGame: null},
  {id: 5},
].map(row => ({...row, homeTeam: {name: 'Home'}, awayTeam: {name: 'Away'},
  venue: {name: 'Field'}, betting: {spread: -3.123456789}}));

async function invoke(flags: string[]) {
  const calls: unknown[][] = [];
  const api = {async scoreboard(...args: unknown[]) { calls.push(args); return rows; }} as unknown as CfbdApi;
  let stdout = '', stderr = '';
  const exitCode = await runCli(['scoreboard', ...flags], {api, environment: {},
    io: {stdout: v => { stdout += v; }, stderr: v => { stderr += v; }}});
  return {exitCode, stdout, stderr, calls};
}

for (const [flag, expected] of [
  ['--neutral-site=true', [2]], ['--neutral-site=false', [1, 3]],
  ['--conference-game=true', [1]], ['--conference-game=false', [2, 3]],
] as const) {
  test(`scoreboard ${flag} matches reported booleans locally`, async () => {
    const r = await invoke([flag, '--conference=ACC', '--classification=fbs']);
    expect(r.exitCode).toBe(0); expect(r.stderr).toBe('');
    expect(r.calls).toEqual([[{conference: 'ACC', classification: 'fbs'}]]);
    const d = parse(r.stdout); expect(d.scoreboard.map((g: {id: number}) => g.id)).toEqual(expected);
    expect(d.count).toBe(expected.length); expect(d.scoreboard[0].betting.spread).toBe(-3.123456789);
    expect(d.filters).toEqual({[flag.startsWith('--neutral') ? 'neutral_site' : 'conference_game']: flag.endsWith('true')});
  });
}
test('scoreboard boolean context intersects ID and existing filters and preserves defaults', async () => {
  const r = await invoke(['--neutral-site=false', '--conference-game=false', '--id=3', '--venue=field']);
  expect(r.exitCode).toBe(0); expect(parse(r.stdout).count).toBe(1);
  expect(parse((await invoke(['--neutral-site=true', '--id=1'])).stdout).count).toBe(0);
  const all = parse((await invoke([])).stdout);
  expect(all.filters).toBeUndefined(); expect(all.count).toBe(5);
});
for (const flag of ['neutral-site', 'conference-game']) {
  for (const value of ['', 'yes', '0', 'TRUE']) {
    test(`invalid scoreboard ${flag} ${JSON.stringify(value)} fails before fetching`, async () => {
      const r = await invoke([`--${flag}=${value}`]);
      expect(r.exitCode).toBe(2); expect(r.stdout).toBe(''); expect(r.calls).toEqual([]);
      expect(parse(r.stderr).error).toBeDefined();
    });
  }
}
test('scoreboard context help is offline', async () => {
  const r = await invoke(['--help']); expect(r.calls).toEqual([]);
  expect(r.stdout).toContain('--neutral-site'); expect(r.stdout).toContain('--conference-game');
});
