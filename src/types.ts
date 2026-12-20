export type Severity = 'info' | 'low' | 'medium' | 'high';

export interface BaseServer {
  name: string;
  /** Config file the server was read from. */
  configPath: string;
  /** Where inside the file: 'user' for the top level, 'project:<path>' for ~/.claude.json projects. */
  scope: string;
  /** 1-based line of the server key in the raw file text (1 if it could not be located). */
  line: number;
}

export interface StdioServer extends BaseServer {
  kind: 'stdio';
  command: string;
  args: string[];
  env: Record<string, string>;
}

export interface RemoteServer extends BaseServer {
  kind: 'remote';
  url: string;
  headers: Record<string, string>;
  /** Other fields that may carry auth (e.g. `env`, `auth`, `oauth`), used by MCP003. */
  hasAuthField: boolean;
}

export type Server = StdioServer | RemoteServer;

export interface ParsedConfig {
  path: string;
  /** Human label, e.g. "Claude Desktop". */
  source: string;
  servers: Server[];
  /** Set when the file could not be read or is not valid JSON. */
  error?: string;
  /** Non-fatal problems, e.g. an entry that is neither stdio nor remote. */
  warnings: string[];
}

/** What a rule reports. The engine adds the rule id and severity. */
export interface Hit {
  message: string;
  fix: string;
  server?: Server;
}

export interface Rule {
  id: string;
  severity: Severity;
  /** Short name for docs and the README table. */
  title: string;
  /** Runs once per server. */
  check?(server: Server): Hit[];
  /** Runs once with every server from every config (for cross-server rules). */
  checkAll?(servers: Server[]): Hit[];
}

export interface Finding {
  ruleId: string;
  severity: Severity;
  message: string;
  fix: string;
  configPath?: string;
  serverName?: string;
  line: number;
}
