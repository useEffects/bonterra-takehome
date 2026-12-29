# Bonterra emergency assistance MCP server

Headless MCP server for Community Bridge's fictional emergency-assistance workflow. It supports
participant and fund lookup, assistance requests, approval/rejection, simulated payments, and
funding summaries. No frontend or real payment provider is included.

## Setup

Use Node.js 22.18+ and pnpm 10.28.0, or enter the pinned Nix environment:

```bash
nix develop
pnpm install --frozen-lockfile
pnpm build
pnpm seed
```

If Nix flakes are not enabled globally, use `nix --extra-experimental-features 'nix-command flakes' develop`.

`pnpm seed` is repeatable and preserves existing data. `pnpm reset` deletes local business data and
restores the synthetic fixtures; use it only when you intend to discard the database.

## Run

```bash
pnpm --filter @bonterra/mcp-server dev       # stdio (default)
pnpm --filter @bonterra/mcp-server dev:http  # Streamable HTTP at /mcp
pnpm --filter @bonterra/mcp-server dev:sse   # legacy SSE at /sse and /messages
```

HTTP defaults to `127.0.0.1:3000`. Override with `BONTERRA_HOST` and `BONTERRA_PORT`.
The database defaults to `.bonterra/data.sqlite`; set `BONTERRA_DB_PATH` to use another path.

Fixture selectors are optional: `bridge-caseworker`, `bridge-manager`, `bridge-finance`,
`harbor-caseworker`, `harbor-manager`, and `harbor-finance`. Set `BONTERRA_TEST_USER` to select one.
The default is the constant Bridge case worker; set `BONTERRA_REQUIRE_IDENTITY=true` to reject
missing or unknown selectors. No authentication infrastructure is required.

## Test and demo

```bash
pnpm test:e2e   # stateful critical user journeys
pnpm test       # full suite: core, MCP, and integration checks
pnpm lint
pnpm typecheck
pnpm format:check
pnpm demo       # discovers tools and completes create -> approve -> pay -> summary
```

The standalone demo uses a temporary database and the three Bridge fixture roles. To use an
existing database, set `BONTERRA_DB_PATH`; add `--reset` only if you want to clear it first.

## Documentation

- [Public repository](https://github.com/useEffects/bonterra-takehome)
- [Agent guide](AGENT.md)
- [Specification](docs/specification.md)
- [Implementation plan](docs/implementation-plan.md)
- [Verification and requirement mapping](docs/verification.md)
- [Original requirements](requirements.txt)
