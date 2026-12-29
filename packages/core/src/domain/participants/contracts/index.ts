export interface Participant {
  id: string;
  nonprofitId: string;
  name: string;
}

export interface ParticipantStore {
  findParticipant(nonprofitId: string, id: string): Participant | undefined;
  listParticipants(nonprofitId: string): Participant[];
}
