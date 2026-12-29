# Implementation plan

Status: Implemented. This is a sequence of work, not application implementation guidance.

| Phase | Work and dependencies                                                      | Completion gate                                                                                 |
| ----- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| 1     | Complete and review the initial specification. No dependency.              | User reviews requirements, assumptions, and open questions before application coding.           |
| 2     | Set up the workspace and quality gates. No dependency.                     | Nix, pnpm/Turborepo, TypeScript, ESLint, and Prettier are available; scaffold checks pass.      |
| 3     | Establish domain rules and persistence; depends on phases 1-2.             | State and budget rules and two-nonprofit seed/reset behavior are testable.                      |
| 4     | Expose MCP capabilities and trusted identities; depends on phase 3.        | Tool discovery, role boundaries, structured errors, and stdio behavior are verified.            |
| 5     | Verify concurrency, retries, and end-to-end workflows; depends on phase 4. | Approval races and duplicate operations are verified; a client demonstrates the full lifecycle. |
| 6     | Assemble submission evidence; depends on phase 5.                          | Record actual checks, limitations, AI workflow examples, and actual time spent.                 |

All phases are complete: requests, participant/fund catalogs, MCP tools, transports, tests, and a
standalone client demonstration.
MCP is a thin NestJS adapter: transports and tool controllers/services; business domains stay in
core. Group related modules by responsibility. The exercise has a three-hour active-work limit;
record limitations and priorities rather than extending scope.

## AI-assisted work and review

- Give AI agents bounded phases, requirement IDs, and completion gates; independently review changes
  and checks, especially roles, unchanged failures, retries, and atomic budget protection.
- Track significant revisions and preserve the initial specification in Git.

## AI workflow evidence

- Specification: “keep docs high level only” led to a concise spec/plan/verification split; Git
  commit `5dd64d7` and formatting/index checks independently verified it.
- Implementation: “proper NestJS … decorators and asynchronous local storage” led to Nest
  controllers/services, tool metadata, and ALS; typechecking and MCP lifecycle tests verified it.
- Debugging: the LangChain fake model emitted no tool call when configured via `responses`; SDK
  inspection showed `chunks` was required. Switching to `AIMessageChunk` was verified by the stdio
  E2E test that discovers and invokes tools.
