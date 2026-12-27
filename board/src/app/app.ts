import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { AskForm } from './ask-form';
import { HostBar } from './host-bar';
import { QuestionCard } from './question-card';
import { Questions } from './questions';

const REFRESH_MS = 3000;

@Component({
  selector: 'app-root',
  imports: [AskForm, HostBar, QuestionCard],
  template: `
    <main>
      <header>
        <h1>Ask anything</h1>
        <p>Your question shows up here for everyone.</p>
      </header>
      @if (hostMode()) {
        <app-host-bar />
      }
      <app-ask-form />
      @if (questions.error()) {
        <p class="error" role="status">{{ questions.error() }}</p>
      }
      @if (questions.loaded()) {
        <p class="count">{{ openCount() }} open {{ openCount() === 1 ? 'question' : 'questions' }}</p>
      }
      <section aria-label="Questions">
        @for (question of sorted(); track question.id) {
          <app-question-card [question]="question" />
        } @empty {
          <p class="empty">{{ questions.loaded() ? 'No questions yet. Be the first to ask.' : 'Loading questions…' }}</p>
        }
      </section>
    </main>
  `,
  styles: `
    main { display: grid; gap: 20px; max-width: 760px; margin: 0 auto; padding: 32px 16px 64px; }
    h1 { margin: 0; font-size: 2.2rem; line-height: 1.15; }
    header p { margin: 6px 0 0; color: var(--muted); }
    .count { margin: 0; font-weight: 600; }
    section { display: grid; gap: 12px; }
    .empty { margin: 24px 0; text-align: center; color: var(--muted); }
  `,
})
export class App {
  protected readonly questions = inject(Questions);
  protected readonly hostMode = signal(location.hash === '#host');

  /** Open questions first, then answered ones. Each group is ordered by votes, then newest first. */
  protected readonly sorted = computed(() =>
    // The list arrives newest first and sorting is stable, so equal votes stay newest first.
    [...this.questions.all()].sort((a, b) => Number(a.answered) - Number(b.answered) || b.votes - a.votes),
  );

  protected readonly openCount = computed(() => this.questions.all().filter((q) => !q.answered).length);

  constructor() {
    const updateMode = () => this.hostMode.set(location.hash === '#host');
    addEventListener('hashchange', updateMode);
    void this.questions.refresh();
    const timer = setInterval(() => void this.questions.refresh(), REFRESH_MS);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
      removeEventListener('hashchange', updateMode);
    });
  }
}
