# audit-mcp

**ESLint for your MCP configs: a fast, offline check for risky MCP server settings, run with one `npx` command.**

```sh
npx @pridev07/audit-mcp
```

MCP servers can reach your code, credentials and CI/CD, yet many are installed without a second look: unpinned `npx` packages, tokens pasted into JSON, plain-`http://` URLs. `audit-mcp` finds your MCP config files, checks every server entry against a small set of rules, and tells you what is risky and how to fix it.

- **Offline.** No network calls, no telemetry. It reads JSON files and nothing else.
- **Static.** It never starts, executes or connects to any MCP server.
- **Safe output.** Secret values are masked (at most the first 4 characters are ever shown).
- **No dependencies.** Node 18+, nothing to install at runtime.

## Example

```text
audit-mcp 0.1.0

~/.cursor/mcp.json (Cursor (user))
  github line 3
    HIGH   MCP001  env.GITHUB_PERSONAL_ACCESS_TOKEN holds a hardcoded GitHub token (ghp_****).
                   fix: Reference an environment variable (e.g. "${NAME}") or load it from a secret manager instead of storing the literal in this file.
    MEDIUM MCP004  npx runs "@modelcontextprotocol/server-github" with no version, so a compromised later release would be executed on your machine at the next start.
                   fix: Pin an exact version, e.g. "@modelcontextprotocol/server-github@1.2.3", and update it deliberately.
    MEDIUM MCP005  npx -y installs and runs a missing package without asking you first.
                   fix: Install the pinned package once yourself, then drop -y so an unexpected download needs your approval.
  fetch-remote line 16
    HIGH   MCP002  Remote URL http://api.example.com uses plain http://, so traffic and credentials can be read or altered in transit.
                   fix: Use an https:// URL.
  ...

info: 6 server(s) found: 4 stdio (run locally as a process), 2 remote (reached over the network).
Summary: 3 high, 5 medium, 1 low (9 findings in 1 of 1 config file)
Score: 28/100 (100 minus 15 per high, 5 per medium, 2 per low)
Static analysis only: this cannot tell you whether a server is malicious.
```

## Usage

You can also install it globally (`npm install -g @pridev07/audit-mcp`) and run it as `audit-mcp`; the examples below use that short form.

```sh
audit-mcp                    # auto-discover configs on this machine and in the current directory
audit-mcp path/to/mcp.json   # audit one file
audit-mcp ./my-project       # audit the project configs inside a directory
audit-mcp --json             # machine-readable report
audit-mcp --sarif            # SARIF 2.1.0, for GitHub code scanning
audit-mcp --fail-on high     # exit 1 if any finding is high (or medium / low)
audit-mcp --no-color         # plain output
```

| Exit code | Meaning                                                                    |
| --------- | -------------------------------------------------------------------------- |
| `0`       | No findings at or above `--fail-on` (always `0` when `--fail-on` is unset) |
| `1`       | At least one finding at or above `--fail-on`                               |
| `2`       | Usage error, or a config file could not be read or parsed                  |

A file that cannot be parsed is reported with its error and makes the run exit `2`: the audit is incomplete, so it never prints a score for it.

### Where it looks

| Tool           | Location                                                                                                                                                                            |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Claude Desktop | macOS `~/Library/Application Support/Claude/claude_desktop_config.json`, Windows `%APPDATA%/Claude/claude_desktop_config.json`, Linux `~/.config/Claude/claude_desktop_config.json` |
| Claude Code    | `.mcp.json` in the project, and `~/.claude.json` (including per-project servers)                                                                                                    |
| Cursor         | `~/.cursor/mcp.json` and `.cursor/mcp.json`                                                                                                                                         |
| VS Code        | `.vscode/mcp.json` (comments are allowed)                                                                                                                                           |
| Anything else  | Any path you pass: `audit-mcp <path>`                                                                                                                                               |

Both `mcpServers` and `servers` are read. Entries with `command` are stdio servers; entries with `url` are remote servers. Missing files are skipped silently.

## Rules

| ID       | Severity | What it catches                                                                                                                                                                          |
| -------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MCP001` | high     | Hardcoded secret in `env` or `headers` (`sk-`, `ghp_`, `AKIA`, `xox*`, JWTs, or a literal under a `*TOKEN` / `*KEY` / `*SECRET` name). `${VAR}`, `$VAR` and `%VAR%` references are fine. |
| `MCP002` | high     | Remote URL using `http://` (localhost and loopback excluded).                                                                                                                            |
| `MCP003` | medium   | Remote server with no auth header, token field or credential in the URL.                                                                                                                 |
| `MCP004` | medium   | `npx` / `uvx` / `bunx` package without an exact pinned version. A later compromised release would run on your machine.                                                                   |
| `MCP005` | medium   | `npx -y` / `--yes`: a missing package is installed and run without asking. Often fires together with MCP004; they are different problems.                                                |
| `MCP006` | high     | Shell wrapper with an inline script (`sh -c`, `bash -c`, `cmd /c`, `powershell -c`), or `curl ... \| sh`. `cmd /c npx\|uvx\|node` is ignored unless it pipes, chains or uses curl/wget.  |
| `MCP007` | medium   | Filesystem-style server pointed at `/`, `~`, a home directory or a drive root.                                                                                                           |
| `MCP008` | low      | Server name or package exactly one edit away from a well-known official server (names of 6+ characters only).                                                                            |
| `MCP009` | low      | The same server name in several config files, or the same definition under different names.                                                                                              |
| `MCP010` | info     | Summary: how many servers are stdio vs remote. Never fails a build.                                                                                                                      |

The score is `100 − 15 per high − 5 per medium − 2 per low`, never below 0. Info findings are free.

## Use it in CI

Fail the build when a config contains a high-severity problem:

```yaml
- run: npx @pridev07/audit-mcp --fail-on high
```

Pin the version of `audit-mcp` itself (`npx @pridev07/audit-mcp@0.1.0 ...`) for the same reason it flags unpinned servers.

Upload results to GitHub code scanning (findings are attached to the line of each server in the file):

```yaml
jobs:
  audit-mcp:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      security-events: write
    steps:
      - uses: actions/checkout@v4
      - run: npx @pridev07/audit-mcp --sarif > audit-mcp.sarif
      - uses: github/codeql-action/upload-sarif@v3
        with:
          sarif_file: audit-mcp.sarif
```

Without `--fail-on`, `--sarif` exits `0` unless a file cannot be parsed (`2`), so the upload step still runs when there are findings. Add a separate `npx @pridev07/audit-mcp --fail-on high` step if you also want the build to fail.

## Limitations

`audit-mcp` is static analysis of configuration files. Please read this before trusting a clean result.

- **It cannot tell whether a server is malicious.** A pinned, authenticated, `https` server can still be hostile or buggy. A clean report means none of these specific, known-risky settings were found, not that your setup is safe.
- It does not look inside packages, check them against vulnerability databases, or verify that a version exists.
- It checks `env` and `headers` for secrets, not command-line arguments. A token passed as `--token abc` is not detected.
- It does not check that a `${VAR}` reference is actually defined or stored safely.
- The typosquat check uses a small built-in list of official server names and only catches single-character differences.
- A server that authenticates by other means (a network allowlist, a local proxy) will still trigger MCP003.
- Only the config locations listed above are discovered. Settings stored elsewhere (for example inside editor `settings.json`) are not read.

## Contributing

Issues and pull requests are welcome. Please keep the project small and focused: each finding must be explainable in one sentence, and the tool must stay offline.

```sh
git clone https://github.com/YOUR_GITHUB_USER/audit-mcp.git
cd audit-mcp
npm ci
npm test            # vitest
npm run lint        # eslint + prettier --check
npm run typecheck
npm run build
```

**Adding a rule**

1. Create `src/rules/mcpNNN-short-name.ts` exporting a `Rule` (see `src/types.ts`): an `id`, a `severity`, a `title`, and a `check(server)` for per-server rules or a `checkAll(servers)` for cross-server rules. Each hit is a `message` (one sentence) and a `fix`.
2. Register it in `src/rules/index.ts`.
3. Add fixtures under `test/fixtures/` and a unit test under `test/rules/` covering both flagged and clean cases.
4. Add a row to the table above and an entry to `CHANGELOG.md`.

Never print a full secret: use `mask()` from `src/mask.ts`.

## License

MIT
