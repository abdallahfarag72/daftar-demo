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
      <button
        type="button"
        class="vote"
        [attr.aria-pressed]="question().voted"
        [disabled]="saving() || question().answered || question().mine"
        (click)="vote()"
      >
        Upvote <span class="votes">{{ question().votes }}</span>
      </button>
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
    .vote { margin-top: 12px; }
    .vote[aria-pressed='true'] { border-color: var(--accent); background: var(--accent); color: #fff; }
    .votes { margin-inline-start: 6px; font-weight: 700; }
    .host { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
  `,
})
export class QuestionCard {
  protected readonly api = inject(Api);
  protected readonly questions = inject(Questions);
  protected readonly error = signal('');
  protected readonly saving = signal(false);
  readonly question = input.required<Question>();

  protected async vote(): Promise<void> {
    if (this.saving()) return; // a second press can arrive before the button is disabled
    this.saving.set(true);
    await this.run(this.questions.setVoted(this.question(), !this.question().voted));
    this.saving.set(false);
  }

  protected async run(action: Promise<void>): Promise<void> {
    this.error.set('');
    await action.catch((error: Error) => this.error.set(error.message));
  }
}
