import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import MapControls from './MapControls';

const onPanel = jest.fn();
const onGlobe = jest.fn();
const PANELS = [
  { name: 'dial', title: 'Time of day', width: 'w-[248px]', icon: 'sun', body: 'the dial, large', phoneFace: <i>the dial</i> },
  { name: 'draw', title: 'What to draw', width: 'w-[248px]', icon: 'layers', body: 'switches', phoneMenu: true },
  { name: 'how', title: 'How we know this', width: 'w-[300px]', icon: <svg />, body: 'sources' },
];
const controls = (phone: boolean, panel: string | null) =>
  render(
    <MapControls phone={phone} globe={false} onGlobe={onGlobe} panel={panel} onPanel={onPanel} panels={PANELS} />,
  );

beforeEach(() => jest.clearAllMocks());

it('is a strip of four named buttons, one panel at a time', () => {
  controls(false, 'how');
  expect(screen.getByRole('button', { name: 'How we know this' })).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('region', { name: 'How we know this' })).toHaveTextContent('sources');
  fireEvent.click(screen.getByRole('button', { name: 'What to draw' }));
  fireEvent.click(screen.getByRole('button', { name: 'How we know this' }));
  expect(onPanel.mock.calls).toEqual([['draw'], [null]]);
  fireEvent.click(screen.getByRole('button', { name: 'Globe view' }));
  expect(onGlobe).toHaveBeenCalledWith(true);
});

it('takes the focus into its panel, and Escape closes it and gives the focus back', () => {
  function Controls() {
    const [panel, setPanel] = useState<string | null>(null);
    return <MapControls phone={false} globe={false} onGlobe={onGlobe} panel={panel} onPanel={setPanel} panels={PANELS} />;
  }
  render(<Controls />);
  const press = (name: string) => {
    const button = screen.getByRole('button', { name });
    button.focus();
    fireEvent.click(button);
    return button;
  };
  const escape = () => fireEvent.keyDown(document.activeElement!, { key: 'Escape' });

  const how = press('How we know this');
  expect(screen.getByRole('region', { name: 'How we know this' })).toHaveFocus();
  escape();
  expect(screen.queryByRole('region')).toBeNull();
  expect(how).toHaveFocus();

  press('How we know this');
  const draw = press('What to draw'); // another panel in the same box
  expect(screen.getByRole('region', { name: 'What to draw' })).toHaveFocus();
  escape();
  expect(draw).toHaveFocus();
});

it('is one button on a phone, whose panel holds the rest', () => {
  controls(true, 'draw');
  expect(screen.getByRole('button', { name: 'Map options' })).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'What to draw' })).toHaveTextContent(/the dial.*switches/);
  expect(screen.queryByRole('button', { name: 'Time of day' })).toBeNull(); // its face is there already
  fireEvent.click(screen.getByRole('button', { name: 'Globe view' }));
  expect(onGlobe).toHaveBeenCalledWith(true);
  fireEvent.click(screen.getByRole('button', { name: 'How we know this' }));
  expect(onPanel).toHaveBeenCalledWith('how');
});
