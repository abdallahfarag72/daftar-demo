import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Api } from './api';
import { App } from './app';
import { FakeApi, question } from './fake-api';
import { Questions } from './questions';

describe('Question board', () => {
  let api: FakeApi;
  let fixture: ComponentFixture<App>;
  let page: HTMLElement;

  async function open(): Promise<void> {
    fixture = TestBed.createComponent(App);
    page = fixture.nativeElement;
    await fixture.whenStable();
  }
  const texts = (selector: string) => [...page.querySelectorAll(selector)].map((e) => e.textContent!.trim());
  const button = (label: string) => [...page.querySelectorAll('button')].find((b) => b.textContent!.trim() === label)!;
  async function type(selector: string, value: string): Promise<void> {
    const field = page.querySelector<HTMLInputElement>(selector)!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  beforeEach(() => {
    api = new FakeApi();
    TestBed.configureTestingModule({ providers: [{ provide: Api, useValue: api }] });
  });
  afterEach(() => {
    location.hash = '';
    vi.useRealTimers();
  });

  it('invites the first question when the board is empty', async () => {
    await open();
    expect(texts('.empty')).toEqual(['No questions yet. Be the first to ask.']);
  });

  it('shows open questions first, then answered ones', async () => {
    api.questions = [
      question({ id: '3', body: 'newest', answered: true }),
      question({ id: '2', body: 'middle' }),
      question({ id: '1', body: 'oldest' }),
    ];
    await open();
    expect(texts('.body')).toEqual(['middle', 'oldest', 'newest']);
    expect(texts('.badge')).toEqual(['Answered']);
  });

  it('orders open questions by votes, but keeps answered ones newest first', async () => {
    api.questions = [
      question({ id: '5', body: 'new answered', answered: true, votes: 1 }),
      question({ id: '4', body: 'few', votes: 1 }),
      question({ id: '3', body: 'old answered', answered: true, votes: 9 }),
      question({ id: '2', body: 'most', votes: 5 }),
      question({ id: '1', body: 'none' }),
    ];
    await open();
    expect(texts('.body')).toEqual(['most', 'few', 'none', 'new answered', 'old answered']);
  });

  it('puts the newer of two equally voted questions first', async () => {
    api.questions = [question({ id: '2', body: 'newer', votes: 2 }), question({ id: '1', body: 'older', votes: 2 })];
    await open();
    expect(texts('.body')).toEqual(['newer', 'older']);
  });

  it('moves a question to its new place when you upvote it', async () => {
    const newer = question({ id: '2', body: 'newer' });
    const older = question({ id: '1', body: 'older' });
    api.questions = [newer, older];
    await open();
    api.questions = [newer, { ...older, votes: 1, voted: true }];
    page.querySelectorAll<HTMLButtonElement>('button[aria-pressed]')[1].click();
    await fixture.whenStable();
    expect(api.calls[0].args['p_question']).toBe('1');
    expect(texts('.body')).toEqual(['older', 'newer']);
  });

  it("updates counts and order within a few seconds as other people's votes change", async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const newer = question({ id: '2', body: 'newer' });
    const older = question({ id: '1', body: 'older' });
    api.questions = [newer, older];
    await open();
    async function boardAfterRefresh(questions: FakeApi['questions']): Promise<string[][]> {
      api.questions = questions;
      await vi.advanceTimersByTimeAsync(3000);
      await fixture.whenStable();
      return [texts('.body'), texts('button[aria-pressed]')];
    }
    expect(await boardAfterRefresh([newer, { ...older, votes: 2 }])).toEqual([
      ['older', 'newer'],
      ['Upvote · 2', 'Upvote · 0'],
    ]);
    expect(await boardAfterRefresh([newer, older])).toEqual([
      ['newer', 'older'],
      ['Upvote · 0', 'Upvote · 0'],
    ]);
  });

  it('counts only the open questions', async () => {
    api.questions = [question({ id: '3', answered: true }), question({ id: '2' }), question({ id: '1' })];
    await open();
    expect(texts('.count')).toEqual(['2 open questions']);
  });

  it('uses the singular for one open question', async () => {
    api.questions = [question()];
    await open();
    expect(texts('.count')).toEqual(['1 open question']);
  });

  it('shows zero open questions on an empty board', async () => {
    await open();
    expect(texts('.count')).toEqual(['0 open questions']);
  });

  it('shows zero open questions when all are answered', async () => {
    api.questions = [question({ id: '2', answered: true }), question({ id: '1', answered: true })];
    await open();
    expect(texts('.count')).toEqual(['0 open questions']);
  });

  it('updates the number within a few seconds as the board changes', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    await open();
    async function countAfterRefresh(questions: FakeApi['questions']): Promise<string[]> {
      api.questions = questions;
      await vi.advanceTimersByTimeAsync(3000);
      await fixture.whenStable();
      return texts('.count');
    }
    const first = question({ id: '1' });
    const second = question({ id: '2' });
    // asked, answered, reopened, hidden, cleared
    expect(await countAfterRefresh([second, first])).toEqual(['2 open questions']);
    expect(await countAfterRefresh([second, { ...first, answered: true }])).toEqual(['1 open question']);
    expect(await countAfterRefresh([second, first])).toEqual(['2 open questions']);
    expect(await countAfterRefresh([first])).toEqual(['1 open question']);
    expect(await countAfterRefresh([])).toEqual(['0 open questions']);
  });

  it('shows no number while the questions are loading', async () => {
    api.call = () => new Promise(() => {});
    await open();
    expect(texts('.empty')).toEqual(['Loading questions…']);
    expect(texts('.count')).toEqual([]);
  });

  it('shows no number when the first load fails', async () => {
    api.failWith = 'No connection.';
    await open();
    expect(texts('.error')).toEqual(['No connection.']);
    expect(texts('.count')).toEqual([]);
  });

  it('keeps the last number when a later refresh fails', async () => {
    api.questions = [question()];
    await open();
    api.failWith = 'No connection.';
    await TestBed.inject(Questions).refresh();
    await fixture.whenStable();
    expect(texts('.error')).toEqual(['No connection.']);
    expect(texts('.count')).toEqual(['1 open question']);
  });

  it('shows Anonymous when no name was given', async () => {
    api.questions = [question({ author: null })];
    await open();
    expect(texts('bdi')).toEqual(['Anonymous']);
  });

  it('sends a trimmed question and clears the box', async () => {
    await open();
    await type('textarea', '  Is this waterfall?  ');
    await type('input[name=author]', ' Omar ');
    button('Ask').click();
    await fixture.whenStable();
    expect(api.calls).toEqual([
      { name: 'ask_question', args: { p_device: expect.any(String), p_body: 'Is this waterfall?', p_author: 'Omar' } },
    ]);
    expect(page.querySelector('textarea')!.value).toBe('');
  });

  it('does not send an empty question', async () => {
    await open();
    await type('textarea', '   ');
    expect(button('Ask').disabled).toBe(true);
  });

  it('keeps the text and explains the problem when sending fails', async () => {
    await open();
    await type('textarea', 'Hello?');
    api.failWith = 'Please wait a minute before asking again.';
    button('Ask').click();
    await fixture.whenStable();
    expect(page.querySelector('app-ask-form .error')!.textContent).toBe('Please wait a minute before asking again.');
    expect(page.querySelector('textarea')!.value).toBe('Hello?');
  });

  const toggle = () => page.querySelector<HTMLButtonElement>('button[aria-pressed]');

  it('upvotes a question and shows it as upvoted', async () => {
    api.questions = [question({ votes: 2 })];
    await open();
    expect(toggle()!.textContent!.trim()).toBe('Upvote · 2');
    expect(toggle()!.getAttribute('aria-pressed')).toBe('false');
    api.questions = [question({ votes: 3, voted: true })];
    toggle()!.click();
    await fixture.whenStable();
    expect(api.calls).toEqual([
      { name: 'set_vote', args: { p_device: localStorage.getItem('board-device'), p_question: 'q1', p_voted: true } },
    ]);
    expect(toggle()!.textContent!.trim()).toBe('Upvoted · 3');
    expect(toggle()!.getAttribute('aria-pressed')).toBe('true');
  });

  it('takes a vote back', async () => {
    api.questions = [question({ votes: 3, voted: true })];
    await open();
    api.questions = [question({ votes: 2 })];
    button('Upvoted · 3').click();
    await fixture.whenStable();
    expect(api.calls).toEqual([
      { name: 'set_vote', args: { p_device: expect.any(String), p_question: 'q1', p_voted: false } },
    ]);
    expect(toggle()!.textContent!.trim()).toBe('Upvote · 2');
    expect(toggle()!.getAttribute('aria-pressed')).toBe('false');
  });

  it('still shows a vote as given after a reload, using the same device', async () => {
    api.questions = [question()];
    await open();
    button('Upvote · 0').click();
    await fixture.whenStable();
    fixture.destroy();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: Api, useValue: api }] });
    api.questions = [question({ votes: 1, voted: true })];
    await open();
    expect(toggle()!.textContent!.trim()).toBe('Upvoted · 1');
    expect(toggle()!.getAttribute('aria-pressed')).toBe('true');
    toggle()!.click();
    await fixture.whenStable();
    expect(api.calls[1].args['p_device']).toBe(api.calls[0].args['p_device']);
  });

  it('shows the count but no vote button on your own question', async () => {
    api.questions = [question({ mine: true, votes: 4 })];
    await open();
    expect(texts('.total')).toEqual(['4 votes']);
    expect(toggle()).toBeNull();
  });

  it('shows the count but no vote button on an answered question, even one you upvoted', async () => {
    api.questions = [question({ answered: true, votes: 2, voted: true })];
    await open();
    expect(texts('.total')).toEqual(['2 votes']);
    expect(toggle()).toBeNull();
  });

  it('allows voting again on a reopened question and keeps its votes', async () => {
    api.questions = [question({ answered: true, votes: 2 })];
    await open();
    api.questions = [question({ votes: 2 })];
    await TestBed.inject(Questions).refresh();
    await fixture.whenStable();
    button('Upvote · 2').click();
    await fixture.whenStable();
    expect(api.calls.map((c) => c.name)).toEqual(['set_vote']);
  });

  it('words one vote and no votes correctly', async () => {
    api.questions = [question({ id: '2', mine: true, votes: 1 }), question({ id: '1', mine: true })];
    await open();
    expect(texts('.total')).toEqual(['1 vote', '0 votes']);
  });

  it('explains a failed vote on that question and keeps the count', async () => {
    api.questions = [question({ id: '2', votes: 1 }), question({ id: '1' })];
    await open();
    api.failWith = 'No connection.';
    button('Upvote · 1').click();
    await fixture.whenStable();
    expect(texts('app-question-card:first-of-type .error')).toEqual(['No connection.']);
    expect(texts('app-question-card .error')).toEqual(['No connection.']);
    expect(button('Upvote · 1')).toBeDefined();
  });

  it('hides host actions from the audience', async () => {
    api.questions = [question()];
    await open();
    expect(page.querySelector('.host')).toBeNull();
    expect(page.querySelector('app-host-bar')).toBeNull();
  });

  it('lets the host mark a question as answered or hide it', async () => {
    location.hash = '#host';
    api.isHost.set('token');
    api.questions = [question()];
    await open();
    button('Mark as answered').click();
    await fixture.whenStable();
    button('Hide').click();
    await fixture.whenStable();
    expect(api.calls).toEqual([
      { name: 'set_answered', args: { p_question: 'q1', p_answered: true } },
      { name: 'hide_question', args: { p_question: 'q1' } },
    ]);
  });
});
