import { fileURLToPath } from 'node:url';
import { loadConfig } from '../src/parse.js';
import type { RemoteServer, Server, StdioServer } from '../src/types.js';

export const fixture = (...parts: string[]): string =>
  fileURLToPath(new URL(['fixtures', ...parts].join('/'), import.meta.url));

/** Load every server from a fixture file. */
export function serversFrom(...parts: string[]): Server[] {
  const config = loadConfig(fixture(...parts), 'test');
  if (config.error) throw new Error(config.error);
  return config.servers;
}

export function byName(servers: Server[], name: string): Server {
  const found = servers.find((s) => s.name === name);
  if (!found) throw new Error(`no server named ${name}`);
  return found;
}

export function stdio(over: Partial<StdioServer> = {}): StdioServer {
  return {
    kind: 'stdio',
    name: 'test',
    configPath: '/tmp/a.json',
    scope: 'user',
    line: 1,
    command: 'node',
    args: [],
    env: {},
    ...over,
  };
}

export function remote(over: Partial<RemoteServer> = {}): RemoteServer {
  return {
    kind: 'remote',
    name: 'test',
    configPath: '/tmp/a.json',
    scope: 'user',
    line: 1,
    url: 'https://example.com/mcp',
    headers: {},
    hasAuthField: false,
    ...over,
  };
}
