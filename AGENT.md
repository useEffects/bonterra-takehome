# Bonterra agent guide

## Documentation index

- [Specification](docs/specification.md): goals, scope, business rules, permissions, and open questions.
- [Implementation plan](docs/implementation-plan.md): ordered phases, dependencies, and review gates.
- [Verification](docs/verification.md): acceptance coverage, verification gates, and outstanding evidence.

## Architecture rules

- Use proper domain-based design. Split the application layer by domain; do not put unrelated
  workflows into a single application service.
- Use interfaces everywhere in the core. The application layer consumes those interfaces and
  provides the runtime implementations.
- Use sandwich-style coding: when a large function mixes asynchronous and synchronous operations,
  split them into separate operations. Keep orchestration thin and the synchronous operations
  independently testable.
- Use a single global layer for error management. Do not create separate local error-handling layers.
- Throw errors where they occur; catch and translate them only in the global error layer.
- Keep paired implementation and tests in a folder as `folder/index.ts` and `folder/index.test.ts`;
  do not place them side by side as `foo.ts` and `foo.test.ts`.
- Group related modules in nested folders instead of flat sibling sprawl; for example, keep stdio,
  SSE, and HTTP under `infra/transports`.

Keep the documentation high level. Do not add application implementation details until requested.
The initial specification is for user review before application implementation starts.
