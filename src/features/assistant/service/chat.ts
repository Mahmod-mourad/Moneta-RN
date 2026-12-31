import {
  asked,
  type Conversation,
  earlierIn,
  moved,
  type Problem,
  type Progress,
  stopped,
} from '../domain/conversation';
import { questionFrom } from '../domain/question';
import { type Assistant, AssistantError } from './assistant';

const problemIn = (error: unknown): Problem =>
  error instanceof AssistantError ? error.problem : 'unknown';

/** The questions of whoever is signed in. It lives outside React, so leaving the screen keeps them. */
export class Chat {
  private conversation: Conversation = [];
  private open: AbortController | null = null;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly assistant: Assistant) {}

  getState = (): Conversation => this.conversation;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** One question at a time: a new one gives up the one before. False when nothing was typed. */
  ask = (typed: string): boolean => {
    const text = questionFrom(typed);
    if (text === null) return false;
    void this.answer(text);
    return true;
  };

  stop = (): void => {
    this.giveUp();
    this.set(stopped(this.conversation));
  };

  /** For signing out. Nobody else sees what was asked. */
  forget = (): void => {
    this.giveUp();
    this.set([]);
  };

  private giveUp(): void {
    this.open?.abort();
    this.open = null;
  }

  private async answer(text: string): Promise<void> {
    this.giveUp();
    const door = new AbortController();
    this.open = door;
    const earlier = earlierIn(this.conversation);
    this.set(asked(this.conversation, text));
    const id = this.conversation[0]?.id ?? 0;
    const show = (progress: Progress) => {
      // The next person starts with the same numbers, so the number alone does not tell them apart.
      if (!door.signal.aborted) this.set(moved(this.conversation, id, progress));
    };
    try {
      const answer = await this.assistant.ask(
        { text, earlier },
        (lookUp) => {
          show({ status: 'asking', lookUp });
        },
        door.signal,
      );
      show({ status: 'answered', answer });
    } catch (error) {
      show({ status: 'failed', problem: problemIn(error) });
    }
  }

  private set(next: Conversation): void {
    this.conversation = next;
    this.listeners.forEach((listener) => {
      listener();
    });
  }
}
