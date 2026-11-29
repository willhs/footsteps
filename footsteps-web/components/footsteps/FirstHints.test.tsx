/** @jest-environment jsdom */
import { cleanup, render, screen } from '@testing-library/react';
import FirstHints from './FirstHints';
import { HINTS_KEY } from '@/lib/hints';
import { resetFlags } from '@/lib/flags';

const base = { time: 100, zoom: 2.4, personOpen: false, someoneOnScreen: false };
const shown = () => screen.queryAllByRole('listitem').map((li) => li.getAttribute('data-hint'));

afterEach(() => {
  cleanup();
  resetFlags();
  window.localStorage.clear();
  window.history.replaceState(null, '', '/');
});

it('shows a new visitor how to scrub and zoom, and each hint goes once done', () => {
  const view = render(<FirstHints {...base} />);
  expect(shown()).toEqual(['time', 'zoom']);
  view.rerender(<FirstHints {...base} time={-500} />);
  expect(shown()).toEqual(['zoom']);
  view.rerender(<FirstHints {...base} time={100} zoom={3.2} />); // back at the opening year: still used
  expect(shown()).toEqual([]);
});

it('offers "click someone" only with someone on screen, until a person is opened', () => {
  const view = render(<FirstHints {...base} />);
  view.rerender(<FirstHints {...base} zoom={13} someoneOnScreen />);
  expect(shown()).toEqual(['time', 'person']);
  view.rerender(<FirstHints {...base} zoom={13} personOpen />);
  expect(shown()).toEqual(['time']);
});

it('does not bring used hints back on a later visit', () => {
  const view = render(<FirstHints {...base} />);
  view.rerender(<FirstHints {...base} time={-500} zoom={4} />);
  cleanup();
  resetFlags();
  render(<FirstHints {...base} someoneOnScreen />);
  expect(shown()).toEqual(['person']);
});

it('a nudge of the wheel is not zooming in, and zooming out is not either', () => {
  const view = render(<FirstHints {...base} />);
  view.rerender(<FirstHints {...base} zoom={2.6} />);
  view.rerender(<FirstHints {...base} zoom={1.2} />);
  expect(shown()).toEqual(['time', 'zoom']);
});

it('?hints=0 turns them off, and unreadable memory is read as none used', () => {
  window.history.replaceState(null, '', '/?hints=0');
  render(<FirstHints {...base} />);
  expect(shown()).toEqual([]);
  cleanup();
  resetFlags();
  window.history.replaceState(null, '', '/');
  window.localStorage.setItem(HINTS_KEY, 'not json');
  render(<FirstHints {...base} />);
  expect(shown()).toEqual(['time', 'zoom']);
});
