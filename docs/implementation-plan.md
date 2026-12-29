# Implementation plan

Status: Draft for review. This is a sequence of work, not application implementation guidance.

| Phase | Work and dependencies                                                      | Completion gate                                                                                 |
| ----- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| 1     | Complete and review the initial specification. No dependency.              | User reviews requirements, assumptions, and open questions before application coding.           |
| 2     | Set up the workspace and quality gates. No dependency.                     | Nix, pnpm/Turborepo, TypeScript, ESLint, and Prettier are available; scaffold checks pass.      |
| 3     | Establish domain rules and persistence; depends on phases 1-2.             | State and budget rules and two-nonprofit seed/reset behavior are testable.                      |
| 4     | Expose MCP capabilities and trusted identities; depends on phase 3.        | Tool discovery, role boundaries, structured errors, and stdio behavior are verified.            |
| 5     | Verify concurrency, retries, and end-to-end workflows; depends on phase 4. | Approval races and duplicate operations are verified; a client demonstrates the full lifecycle. |
| 6     | Assemble submission evidence; depends on phase 5.                          | Record actual checks, limitations, AI workflow examples, and actual time spent.                 |

Phase 2 is complete. The requests domain and MCP adapter are implemented; remaining domains and
the standalone client demonstration are pending.
The MCP package is a thin NestJS adapter: transport infrastructure plus tool controllers and
services; business domains stay in core.
Group related modules by responsibility: transports, commands/queries, core contracts, services,
and persistence are nested rather than kept as flat siblings.
The exercise has a three-hour active-work limit, including planning, AI interaction, implementation,
and verification. Do not extend it for extra features; record remaining limitations and priorities.

## AI-assisted work and review

- Give an AI coding agent a bounded phase, relevant requirement IDs, and an explicit completion gate.
- Require a summary of changed files and checks run; independently inspect business behavior and
  failure cases rather than accepting the agent's summary alone.
- Review role boundaries, unchanged state on failures, retry effects, and atomic budget protection.
- Track significant specification revisions and their reasons; preserve the initial version for
  comparison. Keep detailed implementation guidance out of these documents unless requested.
