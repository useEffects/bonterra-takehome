import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync, type SQLOutputValue } from 'node:sqlite';
import type {
  AssistanceRequest,
  RequestFund,
  RequestStatus,
} from '../../../../domain/requests/contracts/model/index.ts';
import type {
  RequestStore,
  RequestUnitOfWork,
} from '../../../../domain/requests/contracts/ports/index.ts';

const fixtures = [
  { nonprofit: 'bridge', participant: 'bridge-p1', fund: 'bridge-general', allocation: 1_000_000 },
  { nonprofit: 'harbor', participant: 'harbor-p1', fund: 'harbor-general', allocation: 500_000 },
] as const;

type Row = Record<string, SQLOutputValue>;

export class SqliteRequestRuntime implements RequestUnitOfWork {
  private readonly database: DatabaseSync;
  private closed = false;

  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.database = new DatabaseSync(path);
    this.database.exec(`
      PRAGMA busy_timeout = 5000;
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS participants (
        nonprofit_id TEXT NOT NULL,
        id TEXT NOT NULL,
        PRIMARY KEY (nonprofit_id, id)
      );
      CREATE TABLE IF NOT EXISTS funds (
        nonprofit_id TEXT NOT NULL,
        id TEXT NOT NULL,
        allocation_cents INTEGER NOT NULL CHECK (allocation_cents >= 0),
        committed_cents INTEGER NOT NULL DEFAULT 0 CHECK (committed_cents >= 0),
        paid_cents INTEGER NOT NULL DEFAULT 0 CHECK (paid_cents >= 0),
        PRIMARY KEY (nonprofit_id, id),
        CHECK (allocation_cents >= committed_cents + paid_cents)
      );
      CREATE TABLE IF NOT EXISTS requests (
        id TEXT PRIMARY KEY,
        nonprofit_id TEXT NOT NULL,
        participant_id TEXT NOT NULL,
        fund_id TEXT NOT NULL,
        purpose TEXT NOT NULL,
        amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
        status TEXT NOT NULL CHECK (status IN ('Pending', 'Approved', 'Rejected', 'Paid')),
        FOREIGN KEY (nonprofit_id, participant_id) REFERENCES participants(nonprofit_id, id),
        FOREIGN KEY (nonprofit_id, fund_id) REFERENCES funds(nonprofit_id, id)
      );
    `);
  }

  async run<T>(operation: (store: RequestStore) => T): Promise<T> {
    this.database.exec('BEGIN IMMEDIATE');
    try {
      const result = operation(this.store());
      this.database.exec('COMMIT');
      return result;
    } catch (error) {
      this.database.exec('ROLLBACK');
      throw error;
    }
  }

  seed(): void {
    this.database.exec('BEGIN IMMEDIATE');
    try {
      this.insertFixtures();
      this.database.exec('COMMIT');
    } catch (error) {
      this.database.exec('ROLLBACK');
      throw error;
    }
  }

  reset(): void {
    this.database.exec('BEGIN IMMEDIATE');
    try {
      this.database.exec('DELETE FROM requests; DELETE FROM funds; DELETE FROM participants;');
      this.insertFixtures();
      this.database.exec('COMMIT');
    } catch (error) {
      this.database.exec('ROLLBACK');
      throw error;
    }
  }

  close(): void {
    if (!this.closed) {
      this.database.close();
      this.closed = true;
    }
  }

  private insertFixtures(): void {
    for (const fixture of fixtures) {
      this.database
        .prepare('INSERT OR IGNORE INTO participants (nonprofit_id, id) VALUES (?, ?)')
        .run(fixture.nonprofit, fixture.participant);
      this.database
        .prepare(
          'INSERT OR IGNORE INTO funds (nonprofit_id, id, allocation_cents) VALUES (?, ?, ?)',
        )
        .run(fixture.nonprofit, fixture.fund, fixture.allocation);
    }
  }

  private store(): RequestStore {
    return {
      findRequest: (nonprofitId, id) => {
        const row = this.database
          .prepare('SELECT * FROM requests WHERE nonprofit_id = ? AND id = ?')
          .get(nonprofitId, id);
        return row ? requestFromRow(row) : undefined;
      },
      listRequests: (nonprofitId) =>
        this.database
          .prepare('SELECT * FROM requests WHERE nonprofit_id = ? ORDER BY rowid')
          .all(nonprofitId)
          .map(requestFromRow),
      insertRequest: (request) => {
        this.database
          .prepare(
            'INSERT INTO requests (id, nonprofit_id, participant_id, fund_id, purpose, amount_cents, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
          )
          .run(
            request.id,
            request.nonprofitId,
            request.participantId,
            request.fundId,
            request.purpose,
            request.amountCents,
            request.status,
          );
      },
      updateRequest: (request) => {
        this.database
          .prepare('UPDATE requests SET status = ? WHERE nonprofit_id = ? AND id = ?')
          .run(request.status, request.nonprofitId, request.id);
      },
      hasParticipant: (nonprofitId, id) =>
        this.database
          .prepare('SELECT 1 FROM participants WHERE nonprofit_id = ? AND id = ?')
          .get(nonprofitId, id) !== undefined,
      findFund: (nonprofitId, id) => {
        const row = this.database
          .prepare('SELECT * FROM funds WHERE nonprofit_id = ? AND id = ?')
          .get(nonprofitId, id);
        return row ? fundFromRow(row) : undefined;
      },
      saveFund: (fund) => {
        this.database
          .prepare(
            'UPDATE funds SET committed_cents = ?, paid_cents = ? WHERE nonprofit_id = ? AND id = ?',
          )
          .run(fund.committedCents, fund.paidCents, fund.nonprofitId, fund.id);
      },
    };
  }
}

function requestFromRow(row: Row): AssistanceRequest {
  return {
    id: String(row.id),
    nonprofitId: String(row.nonprofit_id),
    participantId: String(row.participant_id),
    fundId: String(row.fund_id),
    purpose: String(row.purpose),
    amountCents: Number(row.amount_cents),
    status: requestStatus(row.status),
  };
}

function requestStatus(value: SQLOutputValue | undefined): RequestStatus {
  if (value === 'Pending' || value === 'Approved' || value === 'Rejected' || value === 'Paid') {
    return value;
  }
  throw new Error(`Invalid stored request status: ${String(value)}`);
}

function fundFromRow(row: Row): RequestFund {
  return {
    id: String(row.id),
    nonprofitId: String(row.nonprofit_id),
    allocationCents: Number(row.allocation_cents),
    committedCents: Number(row.committed_cents),
    paidCents: Number(row.paid_cents),
  };
}
