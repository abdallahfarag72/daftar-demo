import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Api } from './api';
import { App } from './app';
import { FakeApi, question } from './fake-api';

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
  afterEach(() => (location.hash = ''));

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
