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

  it('orders each group by most votes', async () => {
    api.questions = [
      question({ id: '4', body: 'answered, few', answered: true, votes: 1 }),
      question({ id: '3', body: 'open, few', votes: 2 }),
      question({ id: '2', body: 'answered, many', answered: true, votes: 9 }),
      question({ id: '1', body: 'open, many', votes: 5 }),
    ];
    await open();
    expect(texts('.body')).toEqual(['open, many', 'open, few', 'answered, many', 'answered, few']);
  });

  it('puts the newer question first when votes are equal', async () => {
    api.questions = [
      question({ id: '3', body: 'newer', votes: 2 }),
      question({ id: '2', body: 'older', votes: 2 }),
      question({ id: '1', body: 'top', votes: 3 }),
    ];
    await open();
    expect(texts('.body')).toEqual(['top', 'newer', 'older']);
  });

  it('updates counts and order within a few seconds when others vote', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const newer = question({ id: '2', body: 'newer' });
    const older = question({ id: '1', body: 'older' });
    api.questions = [newer, older];
    await open();
    expect(texts('.body')).toEqual(['newer', 'older']);
    api.questions = [newer, { ...older, votes: 1 }];
    await vi.advanceTimersByTimeAsync(3000);
    await fixture.whenStable();
    expect(texts('.body')).toEqual(['older', 'newer']);
    expect(texts('button.vote')).toEqual(['▲ 1', '▲ 0']);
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

  const voteButton = () => page.querySelector<HTMLButtonElement>('button.vote')!;
  async function press(element: HTMLButtonElement): Promise<void> {
    element.click();
    await fixture.whenStable();
  }

  it('upvotes a question', async () => {
    api.questions = [question({ votes: 2 })];
    await open();
    expect(voteButton().getAttribute('aria-pressed')).toBe('false');
    await press(voteButton());
    expect(api.calls).toEqual([
      { name: 'set_vote', args: { p_device: expect.any(String), p_question: 'q1', p_voted: true } },
    ]);
    expect(voteButton().textContent!.trim()).toBe('▲ 3');
    expect(voteButton().getAttribute('aria-pressed')).toBe('true');
    expect(voteButton().getAttribute('aria-label')).toBe('Upvote, 3 votes');
  });

  it('takes a vote back', async () => {
    api.questions = [question({ votes: 3, voted: true })];
    await open();
    await press(voteButton());
    expect(api.calls[0].args['p_voted']).toBe(false);
    expect(voteButton().textContent!.trim()).toBe('▲ 2');
    expect(voteButton().getAttribute('aria-pressed')).toBe('false');
  });

  it('still shows the vote after a reload', async () => {
    api.questions = [question()];
    await open();
    await press(voteButton());
    fixture.destroy();
    await open();
    expect(voteButton().textContent!.trim()).toBe('▲ 1');
    expect(voteButton().getAttribute('aria-pressed')).toBe('true');
  });

  it('shows a count of 0 when there are no votes', async () => {
    api.questions = [question()];
    await open();
    expect(voteButton().textContent!.trim()).toBe('▲ 0');
  });

  it('shows the count but no vote button on your own question', async () => {
    api.questions = [question({ mine: true, votes: 1 })];
    await open();
    expect(texts('.votes')).toEqual(['▲ 1 vote']);
    expect(voteButton()).toBeNull();
  });

  it('keeps the count but stops voting when answered, and allows it again when reopened', async () => {
    location.hash = '#host';
    api.isHost.set('token');
    api.questions = [question({ votes: 4, voted: true, answered: true })];
    await open();
    expect(texts('.votes')).toEqual(['▲ 4 votes']);
    expect(voteButton()).toBeNull();
    api.questions = [question({ votes: 4, voted: true })];
    await press(button('Mark as open'));
    expect(voteButton().textContent!.trim()).toBe('▲ 4');
    await press(voteButton());
    expect(voteButton().textContent!.trim()).toBe('▲ 3');
  });

  it('explains on the question why a vote failed and leaves it unchanged', async () => {
    api.questions = [question({ votes: 2 })];
    await open();
    api.failWith = 'No connection.';
    await press(voteButton());
    expect(texts('app-question-card .error')).toEqual(['No connection.']);
    expect(voteButton().textContent!.trim()).toBe('▲ 2');
    expect(voteButton().getAttribute('aria-pressed')).toBe('false');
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
