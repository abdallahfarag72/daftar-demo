import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export const API_URL = 'https://kbcljgdmlmghjkayjoed.supabase.co';
const API_KEY = 'sb_publishable_5F7wCwWXFJRxvpwwEveJrw_BtJDsXtj';
const TOKEN = 'board-host-token';

/** Calls the database functions described in board/API.md. */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);
  private readonly token = signal(sessionStorage.getItem(TOKEN));

  /** True after the host signs in. The database checks every host action itself. */
  readonly isHost = this.token.asReadonly();

  async call<T>(name: string, args: object = {}): Promise<T> {
    return this.post<T>(`/rest/v1/rpc/${name}`, args);
  }

  async signIn(email: string, password: string): Promise<void> {
    const session = await this.post<{ access_token: string }>('/auth/v1/token?grant_type=password', { email, password });
    this.setToken(session.access_token);
    if (!(await this.call<boolean>('is_host'))) {
      this.signOut();
      throw new Error('This account is not the host.');
    }
  }

  signOut(): void {
    this.setToken(null);
  }

  private setToken(token: string | null): void {
    if (token) sessionStorage.setItem(TOKEN, token);
    else sessionStorage.removeItem(TOKEN);
    this.token.set(token);
  }

  private async post<T>(path: string, body: object): Promise<T> {
    const token = this.token();
    const headers: Record<string, string> = { apikey: API_KEY };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    try {
      return await firstValueFrom(this.http.post<T>(API_URL + path, body, { headers }));
    } catch (error) {
      if (!(error instanceof HttpErrorResponse)) throw error;
      if (error.status === 401 && token) {
        this.signOut();
        throw new Error('Your host session ended. Please sign in again.');
      }
      if (error.status === 0) throw new Error('No connection. Trying again.');
      throw new Error(error.error?.message ?? error.error?.msg ?? 'Something went wrong. Please try again.');
    }
  }
}
