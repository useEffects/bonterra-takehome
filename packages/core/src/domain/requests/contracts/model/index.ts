export type RequestStatus = 'Pending' | 'Approved' | 'Rejected' | 'Paid';

export type StaffRole = 'case_worker' | 'program_manager' | 'finance';

export interface RequestActor {
  id: string;
  nonprofitId: string;
  role: StaffRole;
}

export interface RequestDraft {
  participantId: string;
  fundId: string;
  purpose: string;
  amountCents: number;
}

export interface AssistanceRequest extends RequestDraft {
  id: string;
  nonprofitId: string;
  status: RequestStatus;
}

export interface RequestFund {
  id: string;
  nonprofitId: string;
  allocationCents: number;
  committedCents: number;
  paidCents: number;
}

export interface PaymentRecord {
  id: string;
  requestId: string;
  nonprofitId: string;
  fundId: string;
  amountCents: number;
  recordedAt: string;
}
