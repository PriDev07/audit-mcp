import { describe, expect, it } from 'vitest';
import { mcp001 } from '../../src/rules/mcp001-hardcoded-secret.js';
import { byName, remote, serversFrom, stdio } from '../helpers.js';
import { check } from './run.js';

const secret = (env: Record<string, string>) => check(mcp001, stdio({ env }));

describe('MCP001 hardcoded secret', () => {
  it('flags well-known token shapes', () => {
    const tokens = {
      A: 'sk-abcdefghijklmnopqrstuvwxyz',
      B: 'ghp_abcdefghijklmnopqrstuvwxyz0123456789',
      C: 'AKIAIOSFODNN7EXAMPLE',
      D: 'xoxb-1234567890-abcdefghij',
      E: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcdefghijk',
    };
    expect(secret(tokens)).toHaveLength(5);
  });

  it('flags a literal value under a *TOKEN / *KEY / *SECRET name', () => {
    expect(secret({ MY_TOKEN: 'a-long-literal-value' })).toHaveLength(1);
    expect(secret({ SIGNING_SECRET: 'a-long-literal-value' })).toHaveLength(1);
    expect(secret({ API_KEY: 'a-long-literal-value' })).toHaveLength(1);
  });

  it('does not flag ${VAR}, $VAR or %VAR% references (fixture)', () => {
    const servers = serversFrom('rules', 'mcp001-references.json');
    expect(check(mcp001, byName(servers, 'refs-only'))).toEqual([]);
  });

  it('still flags literals next to references (fixture)', () => {
    const servers = serversFrom('rules', 'mcp001-references.json');
    expect(check(mcp001, byName(servers, 'literal'))).toHaveLength(2);
  });

  it('ignores placeholders, short values and non-secret names', () => {
    expect(secret({ API_KEY: '<your key>' })).toEqual([]);
    expect(secret({ API_KEY: 'your-api-key' })).toEqual([]);
    expect(secret({ API_KEY: 'short' })).toEqual([]);
    expect(secret({ LOG_LEVEL: 'a-long-literal-value' })).toEqual([]);
  });

  it('checks headers, including a literal Authorization value', () => {
    const literal = remote({ headers: { Authorization: 'Bearer abcdefgh12345678' } });
    const ref = remote({ headers: { Authorization: 'Bearer ${TOKEN}' } });
    expect(check(mcp001, literal)).toHaveLength(1);
    expect(check(mcp001, ref)).toEqual([]);
  });

  it('never prints more than 4 characters of the secret', () => {
    const value = 'ghp_abcdefghijklmnopqrstuvwxyz0123456789';
    const [hit] = secret({ GH_TOKEN: value });
    expect(hit?.message).toContain('ghp_****');
    expect(hit?.message).not.toContain('ghp_a');
    expect(hit?.message).not.toContain(value.slice(5));
  });

  it('fully hides short secrets and keeps the auth scheme visible', () => {
    const [hit] = check(mcp001, remote({ headers: { 'X-Api-Key': 'abcd1234' } }));
    expect(hit?.message).toContain('(****)');
    const [bearer] = check(
      mcp001,
      remote({ headers: { Authorization: 'Bearer abcdefgh12345678' } }),
    );
    expect(bearer?.message).toContain('Bearer abcd****');
  });
});
