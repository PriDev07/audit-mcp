import { describe, expect, it } from 'vitest';
import { mcp003 } from '../../src/rules/mcp003-no-auth.js';
import { remote, stdio } from '../helpers.js';
import { check } from './run.js';

describe('MCP003 remote without auth', () => {
  it('flags a remote with no headers', () => {
    expect(check(mcp003, remote())).toHaveLength(1);
  });

  it('flags a remote with only non-auth headers', () => {
    expect(check(mcp003, remote({ headers: { 'X-Team': 'a' } }))).toHaveLength(1);
  });

  it('accepts an Authorization or API-key header', () => {
    expect(check(mcp003, remote({ headers: { Authorization: 'Bearer ${T}' } }))).toEqual([]);
    expect(check(mcp003, remote({ headers: { 'X-API-Key': '${K}' } }))).toEqual([]);
  });

  it('accepts an auth/oauth field and credentials in the URL', () => {
    expect(check(mcp003, remote({ hasAuthField: true }))).toEqual([]);
    expect(check(mcp003, remote({ url: 'https://x.example.com/mcp?api_key=${K}' }))).toEqual([]);
    expect(check(mcp003, remote({ url: 'https://u:p@x.example.com/mcp' }))).toEqual([]);
  });

  it('ignores stdio servers', () => expect(check(mcp003, stdio())).toEqual([]));
});
