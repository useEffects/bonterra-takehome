# Initial specification

Status: Implemented. Initial specification is preserved in Git commit `5dd64d7`.
Revisions: constant fixture user by default (strict fixture validation is opt-in); NestJS/ALS and a
safe global error mapper were requested; participant/fund lookup and payment records were added.

## Goals, users, and scope

Community Bridge tracks emergency assistance for existing participants (rent, utilities,
transportation). The headless MCP server replaces spreadsheets and is discoverable by MCP clients.

| ID  | Requirement                                                                                     |
| --- | ----------------------------------------------------------------------------------------------- |
| R1  | Case workers submit requests for existing participants, specifying purpose, amount, and fund.   |
| R2  | Program managers approve or reject pending requests; staff can retrieve requests and statuses.  |
| R3  | Finance staff record simulated full payments for approved requests.                             |
| R4  | All three roles can read their nonprofit's records and funding summaries.                       |
| R5  | Keep exact USD funding balances, prevent overspending and duplicate financial effects.          |
| R6  | Use constant fixture user context; preserve role permissions and nonprofit boundaries.          |
| R7  | Provide persistent local storage, synthetic data for two nonprofits, and separate setup/reset.  |
| R8  | Provide discoverable MCP tools, local stdio, structured results, and separate application logs. |
| R9  | Verify the behavior, including MCP end-to-end, and provide a reproducible client demonstration. |

Synthetic data and simulated payments only. No UI, banking, OAuth implementation, hosting, AI
agent, MCP resources/prompts, intake, grant applications, partial payments, cancellations, refunds,
or external payment failures.

## Business behavior

Requests start `Pending`. The only transitions are `Pending -> Approved`, `Pending -> Rejected`,
and `Approved -> Paid`. Submission does not reserve funds. Approval atomically reserves the full
amount only when sufficient funds exist. Rejection leaves funding unchanged. Payment moves the full
approved amount from committed to paid; available funding is not reduced again. Requests cannot be
edited after submission. R2-R5

- Fund allocation is fixed. `Available = allocation - committed - paid`.
- Amounts must be positive USD, exact to the cent; fractional cents and invalid inputs are rejected.
- Participant and fund must exist in the caller's nonprofit. Request purpose is required.
- Invalid or unauthorized actions leave business state unchanged. Insufficient funding leaves a
  pending request pending.
- Duplicate approval or payment returns a domain error without changing business state. A retry
  after a successful action does not repeat its financial effect; staff can retrieve the result.
- Rejection is final. An already rejected request cannot be approved or paid.
- Competing approvals must not overspend a fund. If one succeeds and the other cannot fit, the
  latter remains pending and reports insufficient funding.

## Data, MCP, and permissions

The data is owned by nonprofit: staff identities and their roles, participants, funds, requests, and
payment records. A request belongs to one nonprofit, participant, and fund; a payment belongs to
one approved request. Each fund has one fixed allocation and tracks committed and paid amounts.
Participants and funds have names; payments record a unique request ID, amount, and timestamp.
Amounts are integer USD cents; committed and paid are persisted, while available is derived.
Read access is restricted to the caller's nonprofit. R4-R7

MCP must expose discoverable capabilities for participant lookup, fund lookup, request creation,
approval/rejection, simulated payment, request retrieval, and funding summaries. Inputs must be
validated; outputs must be structured and defined. Errors must be distinguishable as validation,
authorization, not-found, state conflict, insufficient funding, or internal errors.
MCP protocol output must stay separate from application logs. The local transports are stdio,
Streamable HTTP, and legacy SSE; HTTP-style status codes accompany tool errors. R6-R8

| MCP capability                                     | Description and inputs / outputs                                                                             | Side effect                         |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------- |
| `participant_get`, `participant_list`              | Look up one or list scoped participants; participant ID / participant or list                                | Read only                           |
| `fund_get`, `fund_list`, `funding_summary`         | Read balances for one/all funds; optional fund ID / fund or list with allocation, committed, paid, available | Read only                           |
| `request_create`, `request_get`, `request_list`    | Submit or retrieve scoped requests; participant, fund, purpose, cents or request ID / request or list        | Create only for submission          |
| `request_approve`, `request_reject`, `request_pay` | Decide or pay a request; request ID / request                                                                | Atomic transition and budget effect |

Exact public schemas are in [types](../packages/mcp-server/src/types/index.ts); MCP discovery also
publishes input/output schemas. Errors expose safe messages and HTTP-style status codes: validation
400, strict missing/unknown identity 401, forbidden 403, not-found 404, conflicts/insufficient funds
409, and internal failures 500. R8

No authentication is implemented. A constant synthetic case worker is used by default; known fixture
selectors may be configured for role-specific tests. Missing or unknown selectors use the constant
user unless `BONTERRA_REQUIRE_IDENTITY=true` (or `--require-identity`) is set; strict mode rejects
them. All roles can read, case workers alone create, program managers alone approve/reject, and
finance staff alone record payments. Tool arguments, prompts, and stored text never grant
permissions. R6

## Assumptions and open questions

- Assumed: duplicate approval/payment errors, no idempotency key; confirm replayable-success needs.
- Assumed: request status and one payment record suffice; confirm audit-history needs.
- Assumed: cross-nonprofit misses return not-found without revealing existence.
- Clarify: purpose limits, listing filters, approval/rejection reasons, and production identity
  provisioning/OAuth provider and audience.

## Production security (design only)

Future HTTP hosting should validate OAuth signatures via trusted issuer keys, issuer, audience,
expiry, and scopes; reject missing/invalid tokens. Map subjects to nonprofit membership and role,
deny unknown/ambiguous mappings, and reuse local role/ownership checks. OAuth and hosting are
outside scope. R6
