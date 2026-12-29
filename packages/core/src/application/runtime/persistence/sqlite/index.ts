import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync, type SQLOutputValue } from 'node:sqlite';
import type { Fund } from '../../../../domain/funding/contracts/index.ts';
import type { Participant } from '../../../../domain/participants/contracts/index.ts';
import type {
  AssistanceRequest,
  PaymentRecord,
  RequestStatus,
} from '../../../../domain/requests/contracts/model/index.ts';
import type {
  RequestStore,
  RequestUnitOfWork,
} from '../../../../domain/requests/contracts/ports/index.ts';
import type {
  CatalogStore,
  CatalogUnitOfWork,
} from '../../../../domain/shared/contracts/catalog/index.ts';

const fixtures = [
  {
    nonprofit: 'bridge',
    nonprofitName: 'Community Bridge',
    participants: [
      { id: 'bridge-p1', name: 'Avery Morgan' },
      { id: 'bridge-p2', name: 'Jordan Lee' },
    ],
    funds: [
      { id: 'bridge-general', name: 'General Assistance', allocation: 1_000_000 },
      { id: 'bridge-utilities', name: 'Utilities Assistance', allocation: 250_000 },
    ],
  },
  {
    nonprofit: 'harbor',
    nonprofitName: 'Harbor Community',
    participants: [
      { id: 'harbor-p1', name: 'Casey Rivera' },
      { id: 'harbor-p2', name: 'Taylor Brooks' },
    ],
    funds: [
      { id: 'harbor-general', name: 'General Assistance', allocation: 500_000 },
      { id: 'harbor-utilities', name: 'Utilities Assistance', allocation: 150_000 },
    ],
  },
] as const;

type Row = Record<string, SQLOutputValue>;

export class SqliteRequestRuntime implements RequestUnitOfWork, CatalogUnitOfWork {
  private readonly database: DatabaseSync;
  private closed = false;

  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.database = new DatabaseSync(path);
    this.database.exec(`
      PRAGMA busy_timeout = 5000;
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS nonprofits (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS participants (
        nonprofit_id TEXT NOT NULL,
        id TEXT NOT NULL,
        name TEXT NOT NULL DEFAULT '',
        PRIMARY KEY (nonprofit_id, id)
      );
      CREATE TABLE IF NOT EXISTS funds (
        nonprofit_id TEXT NOT NULL,
        id TEXT NOT NULL,
        name TEXT NOT NULL DEFAULT '',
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
      CREATE TABLE IF NOT EXISTS payments (
        id TEXT PRIMARY KEY,
        request_id TEXT NOT NULL UNIQUE,
        nonprofit_id TEXT NOT NULL,
        fund_id TEXT NOT NULL,
        amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
        recorded_at TEXT NOT NULL,
        FOREIGN KEY (request_id) REFERENCES requests(id),
        FOREIGN KEY (nonprofit_id, fund_id) REFERENCES funds(nonprofit_id, id)
      );
    `);
    this.ensureColumn('participants', 'name');
    this.ensureColumn('funds', 'name');
  }

  async run<T>(operation: (store: RequestStore) => T): Promise<T> {
    return this.transaction('BEGIN IMMEDIATE', () => operation(this.store()));
  }

  async read<T>(operation: (store: CatalogStore) => T): Promise<T> {
    return this.transaction('BEGIN', () => operation(this.catalog()));
  }

  private transaction<T>(begin: 'BEGIN' | 'BEGIN IMMEDIATE', operation: () => T): T {
    this.database.exec(begin);
    try {
      const result = operation();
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
      this.database.exec(
        'DELETE FROM payments; DELETE FROM requests; DELETE FROM funds; DELETE FROM participants; DELETE FROM nonprofits;',
      );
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
        .prepare('INSERT OR IGNORE INTO nonprofits (id, name) VALUES (?, ?)')
        .run(fixture.nonprofit, fixture.nonprofitName);
      for (const participant of fixture.participants) {
        this.database
          .prepare(
            'INSERT INTO participants (nonprofit_id, id, name) VALUES (?, ?, ?) ON CONFLICT(nonprofit_id, id) DO UPDATE SET name = excluded.name',
          )
          .run(fixture.nonprofit, participant.id, participant.name);
      }
      for (const fund of fixture.funds) {
        this.database
          .prepare(
            'INSERT INTO funds (nonprofit_id, id, name, allocation_cents) VALUES (?, ?, ?, ?) ON CONFLICT(nonprofit_id, id) DO UPDATE SET name = excluded.name',
          )
          .run(fixture.nonprofit, fund.id, fund.name, fund.allocation);
      }
    }
  }

  private ensureColumn(table: 'participants' | 'funds', column: 'name'): void {
    const columns = this.database.prepare(`PRAGMA table_info(${table})`).all();
    if (!columns.some((row) => row.name === column)) {
      this.database.exec(`ALTER TABLE ${table} ADD COLUMN ${column} TEXT NOT NULL DEFAULT ''`);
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
      recordPayment: (payment) => {
        this.database
          .prepare(
            'INSERT INTO payments (id, request_id, nonprofit_id, fund_id, amount_cents, recorded_at) VALUES (?, ?, ?, ?, ?, ?)',
          )
          .run(
            payment.id,
            payment.requestId,
            payment.nonprofitId,
            payment.fundId,
            payment.amountCents,
            payment.recordedAt,
          );
      },
      findPayment: (nonprofitId, requestId) => {
        const row = this.database
          .prepare('SELECT * FROM payments WHERE nonprofit_id = ? AND request_id = ?')
          .get(nonprofitId, requestId);
        return row ? paymentFromRow(row) : undefined;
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

  private catalog(): CatalogStore {
    return {
      findParticipant: (nonprofitId, id) => {
        const row = this.database
          .prepare('SELECT * FROM participants WHERE nonprofit_id = ? AND id = ?')
          .get(nonprofitId, id);
        return row ? participantFromRow(row) : undefined;
      },
      listParticipants: (nonprofitId) =>
        this.database
          .prepare('SELECT * FROM participants WHERE nonprofit_id = ? ORDER BY id')
          .all(nonprofitId)
          .map(participantFromRow),
      findFund: (nonprofitId, id) => {
        const row = this.database
          .prepare('SELECT * FROM funds WHERE nonprofit_id = ? AND id = ?')
          .get(nonprofitId, id);
        return row ? fundFromRow(row) : undefined;
      },
      listFunds: (nonprofitId) =>
        this.database
          .prepare('SELECT * FROM funds WHERE nonprofit_id = ? ORDER BY id')
          .all(nonprofitId)
          .map(fundFromRow),
    };
  }
}

export { SqliteRequestRuntime as SqliteRuntime };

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

function fundFromRow(row: Row): Fund {
  return {
    id: String(row.id),
    nonprofitId: String(row.nonprofit_id),
    name: String(row.name),
    allocationCents: Number(row.allocation_cents),
    committedCents: Number(row.committed_cents),
    paidCents: Number(row.paid_cents),
  };
}

function participantFromRow(row: Row): Participant {
  return { id: String(row.id), nonprofitId: String(row.nonprofit_id), name: String(row.name) };
}

function paymentFromRow(row: Row): PaymentRecord {
  return {
    id: String(row.id),
    requestId: String(row.request_id),
    nonprofitId: String(row.nonprofit_id),
    fundId: String(row.fund_id),
    amountCents: Number(row.amount_cents),
    recordedAt: String(row.recorded_at),
  };
}
