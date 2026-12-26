import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL, Api } from './api';

describe('Api', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('passes on the message from the database', async () => {
    const result = TestBed.inject(Api).call('ask_question');
    http.expectOne(`${API_URL}/rest/v1/rpc/ask_question`)
      .flush({ message: 'Too many questions' }, { status: 400, statusText: 'Bad Request' });
    await expect(result).rejects.toThrow('Too many questions');
  });

  it('signs out an account that is not the host', async () => {
    const api = TestBed.inject(Api);
    const result = api.signIn('a@example.com', 'secret');
    http.expectOne((r) => r.url.includes('/auth/v1/token')).flush({ access_token: 'abc' });
    await Promise.resolve().then(() => {});
    await new Promise((r) => setTimeout(r));
    http.expectOne(`${API_URL}/rest/v1/rpc/is_host`).flush(false);
    await expect(result).rejects.toThrow('not the host');
    expect(api.isHost()).toBeNull();
  });
});
