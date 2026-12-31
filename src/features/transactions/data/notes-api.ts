import type { ApiRequest } from '@moneta/networking';
import { z } from 'zod';

import type { Annotation, ServerAnnotation } from '../domain/annotation';

const annotationDto = z.object({
  transactionId: z.string().min(1),
  note: z.string(),
  tags: z.array(z.string()),
  category: z.string().nullable(),
  version: z.number().int().nonnegative(),
});
const changesDto = z.object({
  items: z.array(annotationDto),
  cursor: z.string().min(1),
  hasMore: z.boolean(),
});

/** The bank's copy for each transaction. */
export type Copies = ReadonlyMap<string, ServerAnnotation>;

export interface Changes {
  readonly copies: Copies;
  readonly cursor: string;
  readonly hasMore: boolean;
}

const copyOf = ({ note, tags, category, version }: ServerAnnotation): ServerAnnotation => ({
  note,
  tags,
  category,
  version,
});

/** Without `since`, everything that the person ever wrote. */
export const changesRequest = (since: string | null): ApiRequest<Changes> => ({
  method: 'GET',
  path: ['changes'],
  query: { since: since ?? undefined },
  parse: (body) => {
    const { items, cursor, hasMore } = changesDto.parse(body);
    const copies = new Map(items.map((item) => [item.transactionId, copyOf(item)]));
    // One that stands still would ask for the same page for ever.
    return { copies, cursor, hasMore: hasMore && cursor !== since };
  },
});

export interface EditToSend {
  /** The bank applies an edit with the same id once. */
  readonly id: string;
  readonly transactionId: string;
  /** What the edit is based on. The bank refuses it when it has another version by now. */
  readonly from: ServerAnnotation;
  readonly to: Annotation;
}

/** Sends all three fields, because the merge has already decided about each of them. */
export const editRequest = ({
  id,
  transactionId,
  from,
  to,
}: EditToSend): ApiRequest<ServerAnnotation> => ({
  method: 'PATCH',
  path: ['transactions', transactionId],
  headers: { 'If-Match': `"${String(from.version)}"`, 'Idempotency-Key': id },
  body: { note: to.note, tags: to.tags, category: to.category },
  parse: (body) => copyOf(annotationDto.parse(body)),
});
