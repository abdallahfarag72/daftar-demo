import { signal } from '@angular/core';
import { Question } from './questions';

/** Stands in for the database in tests. Records calls and returns `questions`. */
export class FakeApi {
  readonly isHost = signal<string | null>(null);
  questions: Question[] = [];
  calls: { name: string; args: Record<string, unknown> }[] = [];
  failWith = '';

  async call(name: string, args: Record<string, unknown> = {}): Promise<unknown> {
    if (this.failWith) throw new Error(this.failWith);
    if (name === 'list_questions') return this.questions;
    this.calls.push({ name, args });
    if (name === 'set_vote') this.vote(args['p_question'] as string, args['p_voted'] as boolean);
    return null;
  }

  private vote(id: string, voted: boolean): void {
    this.questions = this.questions.map((q) =>
      q.id === id && q.voted !== voted ? { ...q, voted, votes: q.votes + (voted ? 1 : -1) } : q,
    );
  }
}

export function question(changes: Partial<Question> = {}): Question {
  return {
    id: 'q1',
    body: 'Why specs?',
    author: 'Mona',
    created_at: '2026-01-01T10:00:00Z',
    answered: false,
    mine: false,
    votes: 0,
    voted: false,
    ...changes,
  };
}
