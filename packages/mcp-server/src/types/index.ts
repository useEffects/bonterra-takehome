export type McpRequestStatus = 'Pending' | 'Approved' | 'Rejected' | 'Paid';

export interface McpRequest {
  id: string;
  nonprofitId: string;
  participantId: string;
  fundId: string;
  purpose: string;
  amountCents: number;
  status: McpRequestStatus;
}

export interface RequestCreateInput {
  participantId: string;
  fundId: string;
  purpose: string;
  amountCents: number;
}

export interface RequestIdInput {
  requestId: string;
}

export interface RequestResult {
  request: McpRequest;
}

export interface RequestListResult {
  requests: McpRequest[];
}

export interface McpParticipant {
  id: string;
  nonprofitId: string;
  name: string;
}

export interface McpFund {
  id: string;
  nonprofitId: string;
  name: string;
  allocationCents: number;
  committedCents: number;
  paidCents: number;
  availableCents: number;
}

export interface ParticipantIdInput {
  participantId: string;
}

export interface FundIdInput {
  fundId: string;
}

export interface FundingSummaryInput {
  fundId?: string;
}

export interface ParticipantResult {
  participant: McpParticipant;
}

export interface ParticipantListResult {
  participants: McpParticipant[];
}

export interface FundResult {
  fund: McpFund;
}

export interface FundListResult {
  funds: McpFund[];
}

export type McpErrorCode = string;

export interface McpErrorResult {
  error: {
    statusCode: number;
    code: McpErrorCode;
    message: string;
  };
}
