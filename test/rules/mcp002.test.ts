import { describe, expect, it } from 'vitest';
import { mcp002 } from '../../src/rules/mcp002-insecure-http.js';
import { remote, stdio } from '../helpers.js';
import { check } from './run.js';

const url = (u: string) => check(mcp002, remote({ url: u }));

describe('MCP002 insecure http', () => {
  it('flags http:// to a public host', () => {
    expect(url('http://api.example.com/mcp')).toHaveLength(1);
    expect(url('HTTP://api.example.com/mcp')).toHaveLength(1);
  });

  it('allows https', () => expect(url('https://api.example.com/mcp')).toEqual([]));

  it('excludes localhost and loopback', () => {
    for (const u of [
      'http://localhost:3000/mcp',
      'http://127.0.0.1:8080',
      'http://[::1]:8080',
      'http://dev.localhost/mcp',
    ]) {
      expect(url(u), u).toEqual([]);
    }
  });

  it('does not treat lookalike hosts as local', () => {
    expect(url('http://localhost.evil.com/mcp')).toHaveLength(1);
  });

  it('keeps path and query (possible tokens) out of the message', () => {
    expect(url('http://api.example.com/mcp?token=SECRET123')[0]?.message).not.toContain(
      'SECRET123',
    );
  });

  it('ignores stdio servers', () => expect(check(mcp002, stdio())).toEqual([]));
});
