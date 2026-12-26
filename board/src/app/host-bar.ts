import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from './api';
import { Questions } from './questions';

/** Shown only at the #host address. */
@Component({
  selector: 'app-host-bar',
  imports: [FormsModule],
  template: `
    @if (api.isHost()) {
      <div class="bar">
        <strong>You are the host</strong>
        <button type="button" (click)="clear()">Clear the board</button>
        <button type="button" (click)="api.signOut()">Sign out</button>
      </div>
    } @else {
      <form class="bar" (ngSubmit)="signIn()">
        <input name="email" type="email" placeholder="Host email" aria-label="Host email" autocomplete="username" required [(ngModel)]="email" />
        <input name="password" type="password" placeholder="Password" aria-label="Password" autocomplete="current-password" required [(ngModel)]="password" />
        <button class="primary">Sign in</button>
      </form>
    }
    @if (error()) {
      <p class="error" role="alert">{{ error() }}</p>
    }
  `,
  styles: `
    .bar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
    .bar input { flex: 1 1 200px; }
  `,
})
export class HostBar {
  protected readonly api = inject(Api);
  private readonly questions = inject(Questions);
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly error = signal('');

  protected async signIn(): Promise<void> {
    await this.run(this.api.signIn(this.email(), this.password()));
    this.password.set('');
  }

  protected async clear(): Promise<void> {
    if (confirm('Hide every question on the board?')) await this.run(this.questions.clear());
  }

  private async run(action: Promise<void>): Promise<void> {
    this.error.set('');
    await action.catch((error: Error) => this.error.set(error.message));
  }
}
