import { expect, test } from 'bun:test';
import { parse } from 'yaml';
import type { CfbdApi } from '../src/cfbd/api';
import { runCli } from '../src/index';

const rows = [0, 3, 33].map(id => ({id, startDate: '2026-12-16', status: 'in_progress',
  homeTeam: {name: 'Home'}, awayTeam: {name: 'Away'}, venue: {name: 'Field'},
  betting: {spread: -3.123456789}}));

async function invoke(flags: string[]) {
  const calls: unknown[][] = [];
  const api = {async scoreboard(...args: unknown[]) { calls.push(args); return rows; }} as unknown as CfbdApi;
  let stdout = '', stderr = '';
  const exitCode = await runCli(['scoreboard', ...flags], {api, environment: {},
    io: {stdout: v => { stdout += v; }, stderr: v => { stderr += v; }}});
  return {exitCode, stdout, stderr, calls};
}

for (const id of [0, 3, 33, 99]) {
  test(`scoreboard ID ${id} filters locally with exact equality`, async () => {
    const r = await invoke(['--id', String(id), '--conference=ACC', '--classification=fbs']);
    expect(r.exitCode).toBe(0); expect(r.stderr).toBe('');
    expect(r.calls).toEqual([[{conference: 'ACC', classification: 'fbs'}]]);
    const d = parse(r.stdout);
    expect(d.query).toEqual({conference: 'ACC', classification: 'fbs'});
    expect(d.filters).toEqual({id}); expect(d.count).toBe(id === 99 ? 0 : 1);
    expect(d.scoreboard.map((g: {id: number}) => g.id)).toEqual(id === 99 ? [] : [id]);
    if (id !== 99) expect(d.scoreboard[0].betting.spread).toBe(-3.123456789);
  });
}
test('scoreboard ID intersects local filters and preserves the default list', async () => {
  const r = await invoke(['--id=3', '--status=in_progress', '--venue=field']);
  expect(r.exitCode).toBe(0); expect(parse(r.stdout).count).toBe(1);
  expect(parse((await invoke(['--id=3', '--team=missing'])).stdout).count).toBe(0);
  const all = parse((await invoke([])).stdout);
  expect(all.filters).toBeUndefined(); expect(all.scoreboard.map((g: {id: number}) => g.id)).toEqual([0, 3, 33]);
});
for (const id of ['-1', '1.5', 'NaN', 'Infinity', '9007199254740992', '', '3x']) {
  test(`invalid scoreboard ID ${JSON.stringify(id)} fails before fetching`, async () => {
    const r = await invoke(['--id', id]);
    expect(r.exitCode).toBe(2); expect(r.stdout).toBe(''); expect(r.calls).toEqual([]);
    expect(parse(r.stderr).error).toBeDefined();
  });
}
test('scoreboard ID help is offline', async () => {
  const r = await invoke(['--help']);
  expect(r.stdout).toContain('Local filter: exact game ID'); expect(r.calls).toEqual([]);
});
