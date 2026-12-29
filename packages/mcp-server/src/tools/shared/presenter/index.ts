import type { AssistanceRequest, FundSummary, Participant } from '@bonterra/core';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import type { McpFund, McpParticipant, McpRequest } from '../../../types/index.ts';

export function requestResult(request: AssistanceRequest): CallToolResult {
  const result = toMcpRequest(request);
  return {
    content: [{ type: 'text', text: JSON.stringify({ request: result }) }],
    structuredContent: { request: result },
  };
}

export function listResult(requests: AssistanceRequest[]): CallToolResult {
  const result = requests.map(toMcpRequest);
  return {
    content: [{ type: 'text', text: JSON.stringify({ requests: result }) }],
    structuredContent: { requests: result },
  };
}

function toMcpRequest(request: AssistanceRequest): McpRequest {
  return {
    id: request.id,
    nonprofitId: request.nonprofitId,
    participantId: request.participantId,
    fundId: request.fundId,
    purpose: request.purpose,
    amountCents: request.amountCents,
    status: request.status,
  };
}

export function participantResult(participant: Participant): CallToolResult {
  const result: McpParticipant = {
    id: participant.id,
    nonprofitId: participant.nonprofitId,
    name: participant.name,
  };
  return {
    content: [{ type: 'text', text: JSON.stringify({ participant: result }) }],
    structuredContent: { participant: result },
  };
}

export function participantListResult(participants: Participant[]): CallToolResult {
  const result = participants.map((participant) => ({
    id: participant.id,
    nonprofitId: participant.nonprofitId,
    name: participant.name,
  }));
  return {
    content: [{ type: 'text', text: JSON.stringify({ participants: result }) }],
    structuredContent: { participants: result },
  };
}

export function fundResult(fund: FundSummary): CallToolResult {
  const result = toMcpFund(fund);
  return {
    content: [{ type: 'text', text: JSON.stringify({ fund: result }) }],
    structuredContent: { fund: result },
  };
}

export function fundListResult(funds: FundSummary[]): CallToolResult {
  const result = funds.map(toMcpFund);
  return {
    content: [{ type: 'text', text: JSON.stringify({ funds: result }) }],
    structuredContent: { funds: result },
  };
}

function toMcpFund(fund: FundSummary): McpFund {
  return {
    id: fund.id,
    nonprofitId: fund.nonprofitId,
    name: fund.name,
    allocationCents: fund.allocationCents,
    committedCents: fund.committedCents,
    paidCents: fund.paidCents,
    availableCents: fund.availableCents,
  };
}
