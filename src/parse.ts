import { readFileSync } from 'node:fs';
import { parseJsonLenient } from './jsonc.js';
import { locateKey } from './locate.js';
import type { BaseServer, ParsedConfig, Server } from './types.js';

type Obj = Record<string, unknown>;

const AUTH_FIELDS = ['auth', 'oauth', 'authorization', 'token', 'bearerToken', 'apiKey', 'api_key'];

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Read a file and parse it. Never throws: problems end up in `error`. */
export function loadConfig(path: string, source: string): ParsedConfig {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (e) {
    return { path, source, servers: [], warnings: [], error: `Cannot read file: ${errMsg(e)}` };
  }
  return parseConfig(path, source, text);
}

/** Parse config text into normalized servers. Pure, so it is easy to test. */
export function parseConfig(path: string, source: string, text: string): ParsedConfig {
  const config: ParsedConfig = { path, source, servers: [], warnings: [] };
  let root: unknown;
  try {
    root = parseJsonLenient(text);
  } catch (e) {
    config.error = `Invalid JSON: ${oneLine(errMsg(e))}`;
    return config;
  }
  if (!isObj(root)) {
    config.error = 'Invalid config: top-level value must be a JSON object';
    return config;
  }

  // Top level: Claude Desktop/Code/Cursor use "mcpServers", VS Code uses "servers".
  for (const key of ['mcpServers', 'servers']) {
    collect(config, text, root[key], 'user', [`"${key}"`]);
  }
  // ~/.claude.json keeps per-project servers under projects.<path>.mcpServers.
  if (isObj(root.projects)) {
    for (const [projectPath, project] of Object.entries(root.projects)) {
      if (!isObj(project)) continue;
      collect(config, text, project.mcpServers, `project:${projectPath}`, [
        JSON.stringify(projectPath),
        '"mcpServers"',
      ]);
    }
  }
  return config;
}

function collect(
  config: ParsedConfig,
  raw: string,
  block: unknown,
  scope: string,
  hints: string[],
): void {
  if (block === undefined) return;
  if (!isObj(block)) {
    config.warnings.push(`${hints[hints.length - 1]} is not an object; ignored`);
    return;
  }
  for (const [name, entry] of Object.entries(block)) {
    const base = {
      name,
      configPath: config.path,
      scope,
      line: locateKey(raw, name, hints),
    };
    const server = toServer(base, entry);
    if (server) config.servers.push(server);
    else config.warnings.push(`Server "${name}" has neither "command" nor "url"; skipped`);
  }
}

function toServer(base: BaseServer, entry: unknown): Server | undefined {
  if (!isObj(entry)) return undefined;
  const url = typeof entry.url === 'string' ? entry.url : undefined;
  const command = typeof entry.command === 'string' ? entry.command : undefined;

  if (url !== undefined && command === undefined) {
    return {
      ...base,
      kind: 'remote',
      url,
      headers: stringMap(entry.headers),
      hasAuthField: AUTH_FIELDS.some((f) => entry[f] !== undefined && entry[f] !== ''),
    };
  }
  if (command !== undefined) {
    return {
      ...base,
      kind: 'stdio',
      command,
      args: Array.isArray(entry.args) ? entry.args.map(String) : [],
      env: stringMap(entry.env),
    };
  }
  return undefined;
}

function stringMap(v: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!isObj(v)) return out;
  for (const [k, val] of Object.entries(v)) {
    if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
      out[k] = String(val);
    }
  }
  return out;
}

/** Node's JSON errors can span several lines with a snippet of the file; keep it short. */
function oneLine(message: string): string {
  const flat = message.replace(/\s+/g, ' ').trim();
  return flat.length > 100 ? `${flat.slice(0, 97)}...` : flat;
}

function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
