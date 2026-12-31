/** For tests: the part of a bank that keeps what people write, and a network that can be bad. */
import { ApiError, type ApiRequest, CancelledError, type Send } from '@moneta/networking';

import { PersonDatabase } from '@/database';
import { createTestFile } from '@/database/test-file';

import type { Annotation, ServerAnnotation } from '../domain/annotation';
import { UNTOUCHED } from '../domain/annotation';
import { createNotesRepository } from './notes-repository';

type Failure = ConstructorParameters<typeof ApiError>[0];
type Fault = 'offline' | 'lostAnswer' | null;

const refuse = (failure: Failure) => new ApiError(failure);

export class TestNotesBank {
  /** Changes with each restart of the bank, which then knows no older cursor. */
  run = 'one';
  pageSize = 100;
  /** What goes wrong with a request. A lost answer comes after the bank did the work. */
  fault: (request: ApiRequest<unknown>) => Fault = () => null;
  /** The bank refuses every edit with this. */
  refusal: Failure | null = null;
  /** How often an edit really changed something. */
  applied = 0;
  readonly requests: string[] = [];
  private sequence = 0;
  private readonly copies = new Map<string, { copy: ServerAnnotation; sequence: number }>();
  private readonly known = new Set<string>();

  copy = (id: string): ServerAnnotation => this.copies.get(id)?.copy ?? UNTOUCHED;

  /** Somebody writes on another phone. */
  write(id: string, change: Partial<Annotation>): void {
    const { version, ...old } = this.copy(id);
    this.sequence += 1;
    const copy = { ...old, ...change, version: version + 1 };
    this.copies.set(id, { copy, sequence: this.sequence });
  }

  restart(): void {
    this.run += '+';
  }

  send: Send = async <T>(request: ApiRequest<T>, signal?: AbortSignal) => {
    this.requests.push(`${request.method} ${request.path.join('/')}`);
    await Promise.resolve();
    if (signal?.aborted) throw new CancelledError();
    const fault = this.fault(request);
    if (fault === 'offline') throw refuse({ kind: 'offline' });
    const answer = request.method === 'GET' ? this.changes(request) : this.edit(request);
    if (fault === 'lostAnswer') throw refuse({ kind: 'timeout' });
    return request.parse(JSON.parse(JSON.stringify(answer)));
  };

  private changes({ query }: ApiRequest<unknown>) {
    const [run, after] = query?.['since']?.split('.') ?? [this.run, '0'];
    if (run !== this.run) throw refuse({ kind: 'unexpectedStatus', status: 410 });
    const newer = [...this.copies]
      .filter(([, { sequence }]) => sequence > Number(after))
      .sort(([, one], [, other]) => one.sequence - other.sequence);
    const page = newer.slice(0, this.pageSize);
    return {
      items: page.map(([transactionId, { copy }]) => ({ transactionId, ...copy })),
      cursor: `${this.run}.${String(page.at(-1)?.[1].sequence ?? after)}`,
      hasMore: newer.length > page.length,
    };
  }

  private edit({ path, headers, body }: ApiRequest<unknown>) {
    const [, id = ''] = path;
    const key = `${id} ${headers?.['Idempotency-Key'] ?? ''}`;
    if (this.refusal) throw refuse(this.refusal);
    if (!this.known.has(key)) {
      if (headers?.['If-Match'] !== `"${String(this.copy(id).version)}"`) {
        throw refuse({ kind: 'conflict', code: 'version_conflict' });
      }
      this.write(id, body as Annotation);
      this.known.add(key);
      this.applied += 1;
    }
    return { transactionId: id, ...this.copy(id) };
  }
}

/** A phone with the transactions `a` and `b`, both groceries. */
export async function createTestNotes(bank = new TestNotesBank(), name = 'phone') {
  const file = createTestFile();
  const people = new PersonDatabase(file);
  people.signedIn('layla');
  await people.current().write(async (db) => {
    for (const id of ['a', 'b']) {
      await db.run(
        `INSERT INTO transactions VALUES (?, 'main', 0, 'Card', 'Lidl', 'Groceries', 100, 'EUR')`,
        [id],
      );
    }
  });
  let ids = 0;
  const repository = createNotesRepository({
    send: bank.send,
    database: people.current,
    newId: () => `${name}-${String((ids += 1))}`,
  });
  return { bank, file, people, repository };
}
