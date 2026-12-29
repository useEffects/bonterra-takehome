# Verification and submission evidence

Status: Request-domain tests and MCP stdio tests are implemented. The standalone client demonstration
and remaining domain verification are pending.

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
| R6, R8     | Fixture selector is missing or unknown; inputs are invalid or the amount is nonpositive/fractional-cent. | The constant user is used for missing/unknown selectors; invalid inputs return validation errors without mutation.                                             |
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
- Keep a requirement-to-implementation-to-test mapping; record actual checks, failures and unrun
  checks, exact setup/run/test commands, known limitations, and next priorities. R1-R9
- Include three brief AI workflow examples: requirements/specification, implementation planning or
  coding, and debugging/verification. For each, give prompt context, suggestion/change, and
  independent evidence; include real corrections if any occurred. Do not invent an AI mistake.

The Nix/monorepo scaffold has passed flake checks on all declared platforms, lint, formatting, and
typechecking. Request tests now additionally verify state, balances, roles, persistence, and a
cross-process approval race; MCP tests use a LangChain mock LLM through stdio and exercise
Streamable HTTP and legacy SSE.
