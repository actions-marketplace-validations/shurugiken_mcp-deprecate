# mcp-deprecate

[![CI](https://github.com/shurugiken/mcp-deprecate/actions/workflows/ci.yml/badge.svg)](https://github.com/shurugiken/mcp-deprecate/actions/workflows/ci.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

## What it does

Scan an MCP server for protocol features **deprecated or removed in the [2026-07-28 specification](https://modelcontextprotocol.io/specification/2026-07-28/changelog)**, and get a dated migration checklist.

The 2026-07-28 version of the Model Context Protocol makes the protocol stateless, removes the `initialize` handshake and `Mcp-Session-Id`, and deprecates Roots, Sampling, and Logging. The spec ships the deprecation list as prose with a [12-month feature-lifecycle policy](https://modelcontextprotocol.io/community/feature-lifecycle), but no tooling to find where your code is affected. `mcp-deprecate` is that tooling.

It ships as three surfaces over one rule engine: a **CLI**, a **GitHub Action** CI gate, and an **MCP server**.

## What it flags

Two severities, and the difference matters:

| Severity | Meaning | Examples |
|---|---|---|
| 🔴 **error** | **Removed** in the 2026-07-28 spec. Code that depends on it breaks against a server on that version | `Mcp-Session-Id`, the `initialize` handshake, `logging/setLevel`, `resources/subscribe`, `tasks/list`, error code `-32002`, server-initiated `sampling/createMessage` (and others, run `mcp-deprecate --list-rules`) |
| 🟡 **warning** | **Deprecated**: still works, and most of it stays for at least 12 months. HTTP+SSE is the exception: its three-month window has ended, so the next version can remove it | Roots, Sampling, Logging, the HTTP+SSE transport, `includeContext: "thisServer"/"allServers"` |

It also prints a **manual-review checklist** for changes that have no reliable static signature (e.g. the new required `resultType` field, `server/discover`, `CacheableResult` fields). Every rule cites its originating SEP.

## Install

```bash
npm install -g mcp-deprecate
# or run without installing:
npx mcp-deprecate ./src
```

## 1. CLI

```bash
mcp-deprecate [path] [options]
```

```text
$ mcp-deprecate ./src   # line:column and migration text below are illustrative
...
  ERROR   12:3  initialize / notifications/initialized handshake  [mcp-2575-initialize · SEP-2575]
          MCP is now stateless: the initialize / notifications/initialized handshake is removed.
          → Carry protocol version, client identity, and capabilities in _meta on every request.

Summary: 1 error(s), 0 warning(s) across 1 file(s).
```

| Option | Default | Description |
|---|---|---|
| `-f, --format <fmt>` | `text` | `text`, `md`, or `json` |
| `--fail-on <lvl>` | `error` | Non-zero-exit threshold: `error` (default), `warning` (errors count too), or `none` (findings do not change the exit code) |
| `--no-advisories` | | Hide the manual-review checklist |
| `--list-rules` | | Print the full rule table and exit |
| `-v, --version` | | Print version and exit |
| `-h, --help` | | Print this help and exit |

Generate a migration document:

```bash
mcp-deprecate . --format md --fail-on none > MIGRATION.md   # findings never fail the command
```

Exit codes: `0` no findings at or above `--fail-on` · `1` findings at/above `--fail-on` · `2` usage/scan error.

## 2. GitHub Action

Gate pull requests so no one reintroduces a removed feature:

```yaml
# .github/workflows/mcp-compat.yml
name: MCP compat
on: [pull_request]
jobs:
  mcp-deprecate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: shurugiken/mcp-deprecate@v0.1.0 # pin to a released tag
        with:
          path: "src"
          fail-on: "error"   # use "warning" for a strict gate
```

Inputs: `path` (default `.`), `fail-on` (`error`/`warning`/`none`, default `error`), `format` (`text`/`md`/`json`, default `text`), `version` (npm dist-tag or version, default `latest`), `advisories` (`true`/`false`, default `true`).

## 3. MCP server

> **Security:** the server reads any file path its client requests. It has no path allow-list. Connect it only to trusted MCP clients.

Run `mcp-deprecate` itself as an MCP server so an agent can lint other MCP servers:

```json
{
  "mcpServers": {
    "mcp-deprecate": {
      "command": "npx",
      "args": ["-y", "--package", "mcp-deprecate", "mcp-deprecate-server"]
    }
  }
}
```

Tools: `scan_source(path, format?)` (`format` defaults to `md`), `check_spec_compat(path)`, `list_rules()`.

## Library

```ts
import { scanPath, render, summarize } from "mcp-deprecate";

const findings = await scanPath("./src");
console.log(render(findings, { format: "md" }));
console.log(summarize(findings)); // { errors, warnings, total, filesWithFindings }
```

## How it works

Detection is **signature-based**: distinctive protocol method strings (`logging/setLevel`), headers (`Mcp-Session-Id`), error codes (`-32002`), and official TypeScript SDK schema symbols (`InitializeRequestSchema`). This favors precision over recall. Scans `.ts/.tsx/.js/.jsx/.mjs/.cjs/.py/.json`.

## Current limitations

- It looks for known markers one line at a time. It misses method names put together at runtime and `includeContext` values on the next line, so a clean scan only covers the markers it knows.
- Rules for TypeScript SDK names such as `InitializeRequestSchema` do not fire on Python servers or hand-written JSON-RPC.
- Python docstrings and multi-line template strings are not stripped, so a marker mentioned in one still counts as a hit.
- Folder scans skip hidden and linked folders, `node_modules`, `dist`, `build`, `out`, `coverage`, `vendor`, `__pycache__`, files over 2 MB and files they cannot read. They stop at 10,000 files or 200 levels deep without saying so.
- The package is ESM only, so `require()` needs Node 22.12 or later. On Node 20, load it with `import`. The CLI and the GitHub Action need Node 20 or later.
- The MCP server scans any path its client asks for, so only connect clients you trust.

## What's next

- Say in the report when a scan stopped early or skipped files.
- Add a `--root` option so the MCP server refuses paths outside one folder.

## Sources

- [MCP 2026-07-28 release announcement](https://blog.modelcontextprotocol.io/posts/2026-07-28/)
- [2026-07-28 specification changelog](https://modelcontextprotocol.io/specification/2026-07-28/changelog)
- [Deprecated features registry](https://modelcontextprotocol.io/specification/2026-07-28/deprecated)

## License

MIT © Kwashawn Warren
