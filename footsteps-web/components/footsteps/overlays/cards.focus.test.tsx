// An opened card takes the focus (components/ui/Dismissable.tsx, CardColumn), which its box has to be able to hold.
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import PersonPanel from './PersonPanel';
import PlaceCard from './PlaceCard';
import type { PlaceInput } from '../hooks/usePlaceFacts';

jest.mock('../hooks/usePlaceFacts', () => () => ({ headline: null, rows: [], picture: null }));
jest.mock('../../../lib/lazyModule', () => ({ ...jest.requireActual('../../../lib/lazyModule'), useLazy: () => null }));
jest.mock('./EvidenceNearby', () => () => null);
jest.mock('./Portrait', () => () => null);
jest.mock('./PersonDay', () => () => null);
jest.mock('./PersonName', () => ({ __esModule: true, default: () => null, nameNotes: () => [] }));

const PLACE = { point: { lon: 0, lat: 0 }, time: 1000, year: 1000, grid: null } as unknown as PlaceInput;
const PERSON = { title: 'Forager', detail: '', facts: [], notes: [] };
const close = () => {};

test.each([
  ['place-card', <PlaceCard key="place" {...PLACE} open={{ group: null, onClose: close, onHow: close }} />],
  ['person-card', <PersonPanel key="person" person={PERSON} portrait={{ person: {} as never, year: 1000, lat: 0 }} day={null} place={PLACE} onClose={close} onHow={close} />],
])('the opened %s can hold the focus', (testId, card) => {
  render(card);
  const box = screen.getByTestId(testId);
  box.focus();
  expect(box).toHaveFocus();
});
