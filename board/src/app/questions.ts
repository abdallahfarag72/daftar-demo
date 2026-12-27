import { Injectable, inject, signal } from '@angular/core';
import { Api } from './api';

export interface Question {
  id: string;
  body: string;
  author: string | null;
  created_at: string;
  answered: boolean;
  votes: number;
  /** This device has voted for it. */
  voted: boolean;
  /** Asked from this device. */
  mine: boolean;
}

/** A random ID for this browser, so people can take part without an account. */
function deviceId(): string {
  let id = localStorage.getItem('board-device');
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem('board-device', id);
  }
  return id;
}

@Injectable({ providedIn: 'root' })
export class Questions {
  private readonly api = inject(Api);
  private readonly device = deviceId();
  private latestRequest = 0;

  /** Every visible question, newest first. */
  readonly all = signal<Question[]>([]);
  readonly loaded = signal(false);
  readonly error = signal('');

  async refresh(): Promise<void> {
    const request = ++this.latestRequest;
    try {
      const questions = await this.api.call<Question[]>('list_questions', { p_device: this.device });
      if (request !== this.latestRequest) return; // a newer request is on its way
      this.all.set(questions);
      this.loaded.set(true);
      this.error.set('');
    } catch (error) {
      if (request === this.latestRequest) this.error.set((error as Error).message);
    }
  }

  async ask(body: string, author: string): Promise<void> {
    await this.api.call('ask_question', { p_device: this.device, p_body: body, p_author: author });
    await this.refresh();
  }

  async setVoted(question: Question, voted: boolean): Promise<void> {
    await this.api.call('set_vote', { p_device: this.device, p_question: question.id, p_voted: voted });
    await this.refresh();
  }

  async setAnswered(question: Question, answered: boolean): Promise<void> {
    await this.api.call('set_answered', { p_question: question.id, p_answered: answered });
    await this.refresh();
  }

  async hide(question: Question): Promise<void> {
    await this.api.call('hide_question', { p_question: question.id });
    await this.refresh();
  }

  async clear(): Promise<void> {
    await this.api.call('clear_questions');
    await this.refresh();
  }
}
