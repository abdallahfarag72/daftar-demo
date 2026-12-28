import { DatePipe } from '@angular/common';
import { Component, inject, input, signal } from '@angular/core';
import { Api } from './api';
import { Question, Questions } from './questions';

@Component({
  selector: 'app-question-card',
  imports: [DatePipe],
  template: `
    <article [class.answered]="question().answered">
      <p class="body" dir="auto">{{ question().body }}</p>
      <p class="meta">
        <bdi>{{ question().author || 'Anonymous' }}</bdi> · {{ question().created_at | date: 'HH:mm' }}
        @if (question().answered) {
          <span class="badge">Answered</span>
        }
      </p>
      <div class="votes">
        @if (question().mine || question().answered) {
          <span class="total">{{ question().votes }} {{ question().votes === 1 ? 'vote' : 'votes' }}</span>
        } @else {
          <button type="button" [attr.aria-pressed]="question().voted" (click)="run(questions.vote(question(), !question().voted))">
            {{ question().voted ? 'Upvoted' : 'Upvote' }} · {{ question().votes }}
          </button>
        }
      </div>
      @if (api.isHost()) {
        <div class="host">
          <button type="button" (click)="run(questions.setAnswered(question(), !question().answered))">
            {{ question().answered ? 'Mark as open' : 'Mark as answered' }}
          </button>
          <button type="button" (click)="run(questions.hide(question()))">Hide</button>
        </div>
      }
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }
    </article>
  `,
  styles: `
    article { padding: 16px 20px; border: 1px solid var(--line); border-radius: 16px; background: var(--card); }
    .body { margin: 0; font-size: 1.15rem; white-space: pre-wrap; overflow-wrap: anywhere; }
    .meta { margin: 6px 0 0; color: var(--muted); font-size: .9rem; }
    .answered .body { color: var(--muted); }
    .badge { margin-inline-start: 8px; padding: 2px 10px; border-radius: 99px; background: #dcfce7; color: var(--good); font-weight: 600; }
    .votes { margin-top: 12px; }
    .total { font-weight: 600; }
    [aria-pressed='true'] { border-color: var(--accent); background: var(--accent); color: #fff; font-weight: 600; }
    .host {display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
  `,
})
export class QuestionCard {
  protected readonly api = inject(Api);
  protected readonly questions = inject(Questions);
  protected readonly error = signal('');
  readonly question = input.required<Question>();

  protected async run(action: Promise<void>): Promise<void> {
    this.error.set('');
    await action.catch((error: Error) => this.error.set(error.message));
  }
}
