# Initial specification

Status: Draft; the requests domain and its MCP adapter are implemented. Remaining domains are pending.
Revision: the user selected a constant synthetic user instead of authentication for this exercise.

## Goals, users, and scope

Community Bridge tracks emergency assistance for existing participants, such as rent, utilities,
and transportation. The headless MCP server replaces spreadsheet tracking for a fictional exercise.
Staff must be able to discover and use capabilities through MCP-compatible clients.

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

The exercise uses synthetic data and simulated payments only. No frontend, real banking, OAuth
implementation, hosting, AI agent, MCP resources/prompts, participant intake, grant applications,
partial payments, cancellations, refunds, or external payment failures are in scope.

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
Read access is restricted to the caller's nonprofit. R4-R7

MCP must expose discoverable capabilities for participant lookup, fund lookup, request creation,
approval/rejection, simulated payment, request retrieval, and funding summaries. Inputs must be
validated; outputs must be structured and defined. Errors must be distinguishable as validation,
authorization, not-found, state conflict, insufficient funding, or internal errors.
MCP protocol output must stay separate from application logs. The local transports are stdio,
Streamable HTTP, and legacy SSE; HTTP-style status codes accompany tool errors. R6-R8

No authentication is implemented. A constant synthetic case worker is used by default; known fixture
selectors may be configured for role-specific tests. Missing or unknown selectors use the constant
user. All roles can read, case workers alone create, program managers alone approve/reject, and
finance staff alone record payments. Tool arguments, prompts, and stored text never grant
permissions. R6

## Assumptions and open questions

- Assumed: duplicate approval/payment returns an explicit error rather than an idempotent success;
  there is no caller-supplied idempotency key. Confirm whether clients prefer replayable success.
- Assumed: no audit or event history beyond request status and one payment record is required;
  confirm whether full audit history is needed.
- Assumed: unavailable cross-nonprofit records return not-found, without revealing their existence.
- Clarify with the business: purpose length/allowed values, request listing and filters, and whether
  approvals/rejections need a reason. No such requirement is assumed here.
- Clarify: how an actual deployment provisions fixture-like identities and memberships, and which
  existing OAuth provider and audience are used.

## Production security (design only)

For a future HTTP-hosted MCP server, use the existing OAuth provider's token validation and
authorization policy. Verify signature via trusted issuer keys, issuer, audience, expiry, and
required scopes; reject missing or invalid tokens. Map the validated subject to nonprofit membership
and business role, deny unknown or ambiguous mappings, and apply the same role and ownership checks
as local stdio. Keep OAuth and hosting implementation outside this exercise. R6
