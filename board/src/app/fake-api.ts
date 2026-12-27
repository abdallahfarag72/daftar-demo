import { signal } from '@angular/core';
import { Question } from './questions';

/** Stands in for the database in tests. Records calls and returns `questions`. */
export class FakeApi {
  readonly isHost = signal<string | null>(null);
  questions: Question[] = [];
  calls: { name: string; args: Record<string, unknown> }[] = [];
  failWith = '';
  /** Lets a test change `questions` the way the database would after a vote. */
  onVote = () => {};
  /** Keeps changes unfinished until this resolves. */
  hold = Promise.resolve();

  async call(name: string, args: Record<string, unknown> = {}): Promise<unknown> {
    if (this.failWith) throw new Error(this.failWith);
    if (name === 'list_questions') return this.questions;
    this.calls.push({ name, args });
    await this.hold;
    if (name === 'set_vote') this.onVote();
    return null;
  }
}

export function question(changes: Partial<Question> = {}): Question {
  return { id: 'q1', body: 'Why specs?', author: 'Mona', created_at: '2026-01-01T10:00:00Z', answered: false, votes: 0, voted: false, mine: false, ...changes };
}
