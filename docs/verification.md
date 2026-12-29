# Verification and submission evidence

Status: Core, MCP, transport, scenario, standalone-demo, and stateful critical user journeys are
implemented.

## Four-section completion audit

| Section                 | Status                              | Evidence                                                                                                                                                                                                          |
| ----------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Specification        | Complete                            | Requirements, state/budget rules, data model, MCP contracts, permissions, acceptance examples, plan, security, and open questions are documented; initial spec is preserved in Git.                               |
| 2. Implementation       | Complete with documented deviations | Eleven MCP tools, SQLite persistence, two seeded nonprofits, separate seed/reset, stdio/HTTP/SSE, atomic approvals, and payment records. Constant-user default was requested; strict fixture rejection is opt-in. |
| 3. Verification         | Complete                            | 40 automated tests, including 10 stateful user journeys; cross-process approval races; standalone demo; requirement mapping and exact commands.                                                                   |
| 4. AI-assisted approach | Complete                            | Three real examples with prompts, changes, and independent evidence; includes the fake-model correction.                                                                                                          |

The original submission requested a private repository/archive; the user later requested a public
repository, so [useEffects/bonterra-takehome](https://github.com/useEffects/bonterra-takehome) is
the published submission. No OAuth, banking, hosting, UI, or hosted LLM was added (outside scope).

## Acceptance examples

| ID         | Scenario                                                                                                 | Expected result                                                                                                                                                |
| ---------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1-R5      | Submit $300 against a $10,000 fund; approve it; then pay it.                                             | Submission: $0 committed, $0 paid, $10,000 available. Approval: $300 committed, $0 paid, $9,700 available. Payment: $0 committed, $300 paid, $9,700 available. |
| R2, R5     | Reject a pending $300 request.                                                                           | Request is rejected; fund balances are unchanged.                                                                                                              |
| R2, R5     | Approve $700 when only $600 is available.                                                                | Insufficient funding; request remains pending and balances are unchanged.                                                                                      |
| R2, R3, R5 | Repeat an approval or payment; attempt payment after rejection or approval after payment.                | Duplicate/conflicting actions return explicit errors; no second reservation or payment.                                                                        |
| R5         | Race competing approvals for $600 and $600 against $1,000.                                               | One approval succeeds; the other reports insufficient funding and remains pending.                                                                             |
| R6         | A case worker approves, a manager records payment, or finance creates a request.                         | Forbidden; state unchanged.                                                                                                                                    |
| R6         | A caller attempts to access another nonprofit's participant, fund, or request.                           | Not found; no data disclosure or mutation.                                                                                                                     |
| R6, R8     | Fixture selector is missing or unknown; inputs are invalid or the amount is nonpositive/fractional-cent. | Default mode uses the constant user; strict mode rejects missing/unknown selectors. Invalid inputs return validation errors without mutation.                  |
| R7-R9      | Reset fixtures and run a client through discovery, creation, approval, payment, and summary.             | Repeatable results; correct fixture identities are used for each step.                                                                                         |

## Verification gates and evidence

- Automated tests cover state transitions, exact balances, insufficient funding, retries, roles,
  nonprofit boundaries, invalid input, and constant-user fallback. R1-R6
- Concurrency protection must be verified with competing approvals, not inferred from a single
  sequential approval. Report the observed result and how the race was exercised. R5
- At least one automated test must run through MCP, alongside the reproducible client demonstration.
  The demonstration must use separate case-worker, manager, and finance fixture identities. R8-R9
- Verify stdio, Streamable HTTP, and legacy SSE; check that core errors retain their code, receive
  an HTTP-style status, and expose only safe mapped or tool-decorated messages. R6-R8
- Verify constant-user fallback, AsyncLocalStorage isolation, and decorator-based message overrides.
- Stateful E2E journeys keep the same database and user sessions across handoffs, retries, and
  reconnects; they assert visible status and funding after each step.
- Keep a requirement-to-implementation-to-test mapping; record actual checks, failures and unrun
  checks, exact setup/run/test commands, known limitations, and next priorities. R1-R9
- Include three brief AI workflow examples: requirements/specification, implementation planning or
  coding, and debugging/verification. For each, give prompt context, suggestion/change, and
  independent evidence; include real corrections if any occurred. Do not invent an AI mistake.

## Requirement-to-implementation-to-test mapping

| IDs   | Implementation                                                                                                                                                                            | Verification                                                                                                                                                                                    |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1-R3 | [Request service](../packages/core/src/application/requests/services/request/index.ts), [MCP tools](../packages/mcp-server/src/tools/index.ts)                                            | [Core lifecycle](../packages/core/src/application/requests/services/request/index.test.ts), [MCP scenarios](../packages/mcp-server/src/infra/bootstrap/server/index.test.ts)                    |
| R4    | [Participant service](../packages/core/src/application/participants/services/participant/index.ts), [funding service](../packages/core/src/application/funding/services/funding/index.ts) | [Participant tests](../packages/core/src/application/participants/services/participant/index.test.ts), [funding tests](../packages/core/src/application/funding/services/funding/index.test.ts) |
| R5    | [Rules](../packages/core/src/domain/requests/rules/index.ts), [SQLite runtime](../packages/core/src/application/runtime/persistence/sqlite/index.ts)                                      | [Rule tests](../packages/core/src/domain/requests/rules/index.test.ts), cross-process approval race in core and MCP tests                                                                       |
| R6    | [Fixture context](../packages/mcp-server/src/infra/context/identity/index.ts), [global mapper](../packages/mcp-server/src/infra/errors/mapper/index.ts)                                   | Role, nonprofit, strict/default identity, and safe-message tests                                                                                                                                |
| R7    | [Seed command](../packages/mcp-server/src/infra/bootstrap/seed/index.ts), SQLite migration and payment records                                                                            | [Seed/reset tests](../packages/mcp-server/src/infra/bootstrap/seed/index.test.ts), [migration test](../packages/core/src/application/runtime/persistence/sqlite/index.test.ts)                  |
| R8    | [Nest bootstrap](../packages/mcp-server/src/infra/bootstrap/server/index.ts), [transports](../packages/mcp-server/src/infra/transports)                                                   | [HTTP/SSE tests](../packages/mcp-server/src/infra/transports/http/index.test.ts), stdio scenarios                                                                                               |
| R9    | [Standalone demo](../packages/mcp-server/src/infra/bootstrap/demo/index.ts)                                                                                                               | [Demo E2E](../packages/mcp-server/src/infra/bootstrap/demo/index.test.ts), [stateful journeys](../packages/mcp-server/src/infra/bootstrap/journeys/index.test.ts)                               |

## Critical user journeys

- Case worker submits, manager approves, finance pays, and the case worker reconnects.
- Manager rejects; case worker corrects and resubmits; manager and finance complete the new request.
- Competing approvals exhaust funding; staff retry safely and recover with the remaining amount.
- Bridge and Harbor staff stay isolated across handoffs and reconnects.
- Invalid actions and role mistakes leave state unchanged; strict identity recovers with a fixture.
- Finance reviews approved work and retries safely; managers review queues and reject/approve.
- HTTP session IDs stay stable; HTTP-to-SSE and default-user reconnects retain persisted work.

## Commands and results

Run `nix develop`, then `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm lint`,
`pnpm typecheck`, `pnpm format:check`, and `pnpm test`. Use `pnpm test:e2e` for stateful critical
user journeys; `pnpm test:integration` retains transport, demo, and seed/reset checks. Use
`pnpm seed` or `pnpm reset` for fixtures, and `pnpm demo` for the standalone client.
For stdio, run `pnpm --filter @bonterra/mcp-server dev`; for HTTP or SSE use `dev:http` or `dev:sse`.
HTTP serves `/mcp`; legacy SSE serves `/sse` and `/messages`. Set `BONTERRA_TEST_USER` to a
fixture ID; `BONTERRA_REQUIRE_IDENTITY=true` enables original missing/unknown rejection behavior.

All final checks passed: 40 tests (13 core, 27 MCP, including 10 stateful journeys), plus build,
lint, typecheck, formatting, seed/reset, demo, and package dry-run. Earlier development failures
were corrected: bare pnpm auto-switching on NixOS and fake-model tool-call configuration. SQLite
emits Node 22's experimental warning, not a failure. No checks remain unrun; production OAuth,
banking, hosting, UI, and hosted LLM are intentionally out of scope. Next priorities: production
OAuth, audit history, and richer filters. Active time: approximately 2h 40m, estimated from
turn/commit timestamps with idle gaps excluded.
