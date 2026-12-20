import { expect, test } from 'bun:test';
import { parse } from 'yaml';
import type { CfbdApi } from '../src/cfbd/api';
import { runCli } from '../src/index';

const rows = [
  {id: 1, homeTeam: {id: 0, name: 'Home'}, awayTeam: {id: 3, name: 'Away'}},
  {id: 2, homeTeam: {id: 33, name: 'Home'}, awayTeam: {id: 0, name: 'Away'}},
  {id: 3, homeTeam: {id: 3, name: 'Home'}, awayTeam: {id: 33, name: 'Away'}},
  {id: 4, homeTeam: {name: 'Home'}, awayTeam: {name: 'Away'}},
].map(row => ({...row, neutralSite: false, conferenceGame: true, status: 'in_progress',
  venue: {name: 'Field'}, betting: {spread: -3.123456789}}));

async function invoke(flags: string[]) {
  const calls: unknown[][] = [];
  const api = {async scoreboard(...args: unknown[]) { calls.push(args); return rows; }} as unknown as CfbdApi;
  let stdout = '', stderr = '';
  const exitCode = await runCli(['scoreboard', ...flags], {api, environment: {},
    io: {stdout: v => { stdout += v; }, stderr: v => { stderr += v; }}});
  return {exitCode, stdout, stderr, calls};
}

for (const [teamId, expected] of [[0, [1, 2]], [3, [1, 3]], [33, [2, 3]], [99, []]] as const) {
  test(`scoreboard team ID ${teamId} matches either side exactly`, async () => {
    const r = await invoke(['--team-id', String(teamId), '--conference=ACC', '--classification=fbs']);
    expect(r.exitCode).toBe(0); expect(r.stderr).toBe('');
    expect(r.calls).toEqual([[{conference: 'ACC', classification: 'fbs'}]]);
    const d = parse(r.stdout); expect(d.filters).toEqual({team_id: teamId});
    expect(d.count).toBe(expected.length);
    expect(d.scoreboard.map((g: {id: number}) => g.id)).toEqual(expected);
    if (d.count) expect(d.scoreboard[0].betting.spread).toBe(-3.123456789);
  });
}
test('scoreboard team ID intersects game ID, context and existing filters', async () => {
  const r = await invoke(['--team-id=3', '--id=3', '--neutral-site=false', '--conference-game=true', '--status=in_progress']);
  expect(r.exitCode).toBe(0); expect(parse(r.stdout).count).toBe(1);
  expect(parse((await invoke(['--team-id=0', '--id=3'])).stdout).count).toBe(0);
  const all = parse((await invoke([])).stdout); expect(all.filters).toBeUndefined(); expect(all.count).toBe(4);
});
for (const value of ['-1', '1.5', 'NaN', 'Infinity', '9007199254740992', '', '3x']) {
  test(`invalid scoreboard team ID ${JSON.stringify(value)} fails before fetching`, async () => {
    const r = await invoke(['--team-id', value]);
    expect(r.exitCode).toBe(2); expect(r.stdout).toBe(''); expect(r.calls).toEqual([]);
    expect(parse(r.stderr).error).toBeDefined();
  });
}
test('scoreboard team ID help is offline', async () => {
  const r = await invoke(['--help']); expect(r.calls).toEqual([]); expect(r.stdout).toContain('--team-id');
});
