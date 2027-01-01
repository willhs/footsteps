// The 3D figure opened large is a dialog over the person's card: it takes the focus, keeps it, and Escape closes it alone.
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import Dismissable from '@/components/ui/Dismissable';
import type { Person } from '../layers/peopleGen';
import Avatar3D from './Avatar3D';

jest.mock('../hooks/useAnthropology', () => ({ useAnthropology: () => ({ kind: 'settled', rec: null }) }));
jest.mock('./avatarScene', () => ({ mountAvatar: () => ({ firstFrame: new Promise(() => {}), dispose: () => {} }) }));
jest.mock('../../../lib/avatarSpec', () => ({ avatarSpec: () => ({}), avatarCaption: () => 'Imagined', OTHER_HUMAN_BODY_NOTE: '' }));
jest.mock('../../../lib/avatar', () => ({ portraitLooks: () => ({}) }));

const PERSON = { role: 'forager', age: 30, position: [0, 0] } as unknown as Person;

test('the large figure has the keyboard until Escape, which leaves the card under it open', () => {
  const closeCard = jest.fn();
  render(
    <>
      <Dismissable onClose={closeCard} box={() => null} />
      <Avatar3D person={PERSON} year={1000} lat={0} />
    </>,
  );
  const expand = screen.getByRole('button', { name: 'Open the figure large' });
  expand.focus();
  fireEvent.click(expand);
  const close = screen.getByRole('button', { name: 'Close large view' });
  expect(screen.getByRole('dialog')).toContainElement(close);
  expect(close).toHaveFocus();
  expect(fireEvent.keyDown(close, { key: 'Tab' })).toBe(false); // nowhere else to go in a modal dialog

  fireEvent.keyDown(close, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(closeCard).not.toHaveBeenCalled();
  expect(expand).toHaveFocus();
});

test('a click beside the large figure closes it, a click on it does not', () => {
  render(<Avatar3D person={PERSON} year={1000} lat={0} />);
  fireEvent.click(screen.getByRole('button', { name: 'Open the figure large' }));
  fireEvent.click(screen.getByRole('dialog'));
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  fireEvent.click(screen.getByTestId('avatar-3d-large'));
  expect(screen.queryByRole('dialog')).toBeNull();
});
