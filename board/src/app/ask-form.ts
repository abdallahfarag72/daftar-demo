import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Questions } from './questions';

@Component({
  selector: 'app-ask-form',
  imports: [FormsModule],
  template: `
    <form (ngSubmit)="send()">
      <label for="body">Your question</label>
      <textarea id="body" name="body" rows="3" dir="auto" [maxlength]="max" [(ngModel)]="body"></textarea>
      <div class="row">
        <input name="author" dir="auto" maxlength="40" placeholder="Your name (optional)" aria-label="Your name (optional)" [(ngModel)]="author" />
        <button class="primary" [disabled]="!canSend()">{{ sending() ? 'Sending…' : 'Ask' }}</button>
      </div>
      <p class="hint">{{ body().length }} / {{ max }}</p>
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }
    </form>
  `,
  styles: `
    form { display: grid; gap: 10px; padding: 20px; border-radius: 16px; background: var(--card); border: 1px solid var(--line); }
    label { font-weight: 600; }
    textarea { resize: vertical; }
    .row { display: flex; gap: 10px; }
    .row input { flex: 1; min-width: 0; }
    .hint { margin: 0; color: var(--muted); font-size: .85rem; }
  `,
})
export class AskForm {
  private readonly questions = inject(Questions);
  protected readonly max = 280;
  protected readonly body = signal('');
  protected readonly author = signal('');
  protected readonly sending = signal(false);
  protected readonly error = signal('');
  protected readonly canSend = computed(() => !!this.body().trim() && !this.sending());

  protected async send(): Promise<void> {
    if (!this.canSend()) return;
    this.sending.set(true);
    this.error.set('');
    try {
      await this.questions.ask(this.body().trim(), this.author().trim());
      this.body.set('');
    } catch (error) {
      this.error.set((error as Error).message);
    } finally {
      this.sending.set(false);
    }
  }
}
