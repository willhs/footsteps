import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { FLAG_CHOICES_KEY, MENU_FLAGS, QUICK_SWITCHES } from '@/lib/flagChoices';
import { resetFlags } from '@/lib/flags';
import WhatToDraw from './WhatToDraw';

const set = jest.fn();
const on = new Set<string>(['trees', 'fields', 'humans', 'smoke', 'weather']);
const menu = () => render(<WhatToDraw live={{ isOn: (name) => on.has(name), set }} view={() => ({ year: -1000, latitude: 30, longitude: 62, zoom: 2.4, hour: 10.5, sun: 'north', globe: false })} />);
const flip = (name: string) => fireEvent.click(screen.getByRole('switch', { name }));

beforeEach(() => {
  set.mockClear();
  resetFlags();
  window.localStorage.clear();
  window.history.replaceState(null, '', '/');
});

it('every quick switch is made of menu features', () => {
  const names = MENU_FLAGS.map((f) => f.name);
  for (const { names: parts } of QUICK_SWITCHES) expect(names).toEqual(expect.arrayContaining([...parts]));
});

it('one switch turns its features off together, at once, and remembers it', () => {
  menu();
  expect(screen.getByRole('switch', { name: 'Trees and fields' })).toBeChecked();
  flip('Trees and fields');
  expect(set.mock.calls).toEqual([['trees', false], ['fields', false]]);
  expect(window.location.search).toBe('?trees=0&fields=0');
  expect(JSON.parse(window.localStorage.getItem(FLAG_CHOICES_KEY)!)).toEqual({ trees: false, fields: false });
  expect(screen.queryByText('Reload to apply')).toBeNull();
});

it('a feature read at load waits for a reload', () => {
  menu();
  flip('Ice and old lakes');
  expect(set).not.toHaveBeenCalled();
  expect(screen.getByText('Reload to apply')).toBeInTheDocument();
});

it('opens the whole list', () => {
  menu();
  fireEvent.click(screen.getByText(`All ${MENU_FLAGS.length} options`));
  expect(screen.getAllByRole('switch')).toHaveLength(MENU_FLAGS.length);
});
