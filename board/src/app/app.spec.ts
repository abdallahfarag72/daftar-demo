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

  it('puts the most votes first in each group, and the newer one first when equal', async () => {
    api.questions = [
      question({ id: '5', body: 'answered, few', answered: true, votes: 1 }),
      question({ id: '4', body: 'newer tie', votes: 2 }),
      question({ id: '3', body: 'answered, many', answered: true, votes: 9 }),
      question({ id: '2', body: 'older tie', votes: 2 }),
      question({ id: '1', body: 'most voted', votes: 7 }),
    ];
    await open();
    expect(texts('.body')).toEqual(['most voted', 'newer tie', 'older tie', 'answered, many', 'answered, few']);
  });

  it('updates counts and order when other people vote, without a reload', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    try {
      api.questions = [question({ id: '2', body: 'first', votes: 1 }), question({ id: '1', body: 'second' })];
      await open();
      expect(texts('.body')).toEqual(['first', 'second']);
      api.questions = [question({ id: '2', body: 'first', votes: 1 }), question({ id: '1', body: 'second', votes: 3 })];
      vi.advanceTimersByTime(3000);
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
      expect(texts('.body')).toEqual(['second', 'first']);
      expect(texts('.votes')).toEqual(['3', '1']);
    } finally {
      vi.useRealTimers();
    }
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

  const voteButton = () => page.querySelector<HTMLButtonElement>('button.vote')!;
  const voteCall = (voted: boolean) => ({
    name: 'set_vote',
    args: { p_device: expect.any(String), p_question: 'q1', p_voted: voted },
  });
  async function press(): Promise<void> {
    voteButton().click();
    await fixture.whenStable();
  }

  it('adds a vote and shows that this device voted', async () => {
    api.questions = [question({ votes: 2 })];
    await open();
    expect(voteButton().getAttribute('aria-pressed')).toBe('false');
    api.onVote = () => (api.questions = [question({ votes: 3, voted: true })]);
    await press();
    expect(api.calls).toEqual([voteCall(true)]);
    expect(texts('.votes')).toEqual(['3']);
    expect(voteButton().getAttribute('aria-pressed')).toBe('true');
  });

  it('takes a vote back', async () => {
    api.questions = [question({ votes: 3, voted: true })];
    await open();
    api.onVote = () => (api.questions = [question({ votes: 2 })]);
    await press();
    expect(api.calls).toEqual([voteCall(false)]);
    expect(texts('.votes')).toEqual(['2']);
    expect(voteButton().getAttribute('aria-pressed')).toBe('false');
  });

  it('shows an earlier vote when the board is opened again', async () => {
    api.questions = [question({ votes: 1, voted: true })];
    await open();
    expect(voteButton().getAttribute('aria-pressed')).toBe('true');
    expect(voteButton().disabled).toBe(false);
  });

  it('shows the count of your own question but does not let you vote', async () => {
    api.questions = [question({ votes: 4, mine: true })];
    await open();
    expect(texts('.votes')).toEqual(['4']);
    expect(voteButton().disabled).toBe(true);
    await press();
    expect(api.calls).toEqual([]);
  });

  it('keeps the count of an answered question and stops voting', async () => {
    api.questions = [question({ votes: 5, answered: true })];
    await open();
    expect(texts('.votes')).toEqual(['5']);
    expect(voteButton().disabled).toBe(true);
    await press();
    expect(api.calls).toEqual([]);
  });

  it('sends nothing more when pressed again while saving', async () => {
    api.questions = [question()];
    await open();
    let finish!: () => void;
    api.hold = new Promise<void>((resolve) => (finish = resolve));
    voteButton().click();
    voteButton().click();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    expect(voteButton().disabled).toBe(true);
    voteButton().click();
    finish();
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
    expect(api.calls).toEqual([voteCall(true)]);
    expect(voteButton().disabled).toBe(false);
  });

  it('explains a failed vote on that question and leaves it as it was', async () => {
    api.questions = [question({ votes: 2 })];
    await open();
    api.failWith = 'No connection. Trying again.';
    await press();
    expect(texts('app-question-card .error')).toEqual(['No connection. Trying again.']);
    expect(texts('.votes')).toEqual(['2']);
    expect(voteButton().getAttribute('aria-pressed')).toBe('false');
    expect(voteButton().disabled).toBe(false);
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
