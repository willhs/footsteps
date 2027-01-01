// The caption of a followed day changes the whole time the day plays, so it must not be announced.
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import FollowDay from './FollowDay';
import type { Person } from '../layers/peopleGen';

const mockPerson = { role: 'forager', age: 30 } as unknown as Person;
jest.mock('../hooks/useFollowDay', () => {
  const day = { shown: { person: { role: 'forager', age: 30 }, words: 'gathering', hour: 9, progress: 0.3, over: false }, start: () => {}, stop: () => {}, layers: [] };
  return () => day;
});

test('a day that is playing is not read out as it goes', () => {
  render(<FollowDay ctx={{} as never} camera={{} as never} turnDial={() => {}} target={mockPerson} names={null} year={1000} onLayers={() => {}} onFollow={() => {}} />);
  expect(screen.getByTestId('follow-words')).toHaveTextContent('Gathering');
  expect(screen.queryByRole('status')).toBeNull();
  expect(document.querySelector('[aria-live]')).toBeNull();
});
