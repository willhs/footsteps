import '@testing-library/jest-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MOMENTS, momentAt } from '@/lib/moments';
import TimeReadout, { SETTLED_MS } from './TimeReadout';

const [toba, outOfAfrica, sahul] = MOMENTS;

describe('the one readout', () => {
  it('says the year both ways and the people once, "modelled" only before HYDE', () => {
    const { rerender } = render(<TimeReadout time={-1000} loading={null} note={null} />);
    expect(screen.getByText('1000 BCE')).toBeInTheDocument();
    expect(screen.getAllByText(/people$/)).toHaveLength(1);
    expect(screen.queryByText('modelled')).toBeNull();
    rerender(<TimeReadout time={-20000} loading={null} note={null} />);
    expect(screen.getAllByText('modelled')).toHaveLength(1);
  });
});

describe('what a screen reader hears', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  const heard = () => screen.getByTestId('readout-spoken').textContent;
  const wait = (ms: number) => act(() => void jest.advanceTimersByTime(ms));
  const at = (time: number) => <TimeReadout time={time} loading={null} note={null} />;

  it('is the year that has stood still, not the first one nor those passed on the way', () => {
    const { rerender } = render(at(-1000));
    wait(10 * SETTLED_MS);
    expect(heard()).toBe('');
    for (const year of [-900, -800, -700]) {
      rerender(at(year));
      wait(SETTLED_MS - 1);
    }
    expect(heard()).toBe('');
    wait(1);
    expect(heard()).toMatch(/years ago, 700 BCE, .*people/);
    rerender(at(-1000)); // back where it began: that is news by now
    wait(SETTLED_MS);
    expect(heard()).toContain('1000 BCE');
  });

  it('is the only live region, also while data loads', () => {
    render(<TimeReadout time={-1000} loading={[-1000, -900]} note={null} />);
    expect(screen.getByText('Loading data')).toBeInTheDocument();
    expect(screen.getAllByRole('status')).toEqual([screen.getByTestId('readout-spoken')]);
  });
});

describe('a moment beside the year', () => {
  it('stays on the same line, with arrows to the moments either side', () => {
    const onMoment = jest.fn();
    render(<TimeReadout time={outOfAfrica.year} loading={null} note={outOfAfrica} onMoment={onMoment} />);
    expect(screen.getByTestId('time-readout')).toContainElement(screen.getByTestId('moment-note'));
    fireEvent.click(screen.getByRole('button', { name: `Earlier moment: ${toba.label}` }));
    fireEvent.click(screen.getByRole('button', { name: `Later moment: ${sahul.label}` }));
    expect(onMoment.mock.calls).toEqual([[toba], [sahul]]);
  });

  it('has no arrows while only pointed at, and a dead end at the first moment', () => {
    const { rerender } = render(<TimeReadout time={-1000} loading={null} note={toba} />);
    expect(screen.queryByRole('button')).toBeNull();
    rerender(<TimeReadout time={toba.year} loading={null} note={toba} onMoment={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'No earlier moment' })).toBeDisabled();
  });

  it('belongs to the year the slider stands on, and goes when it leaves', () => {
    expect(momentAt(toba.year + 0.2)).toBe(toba);
    expect(momentAt(toba.year + 40)).toBeNull();
    expect(MOMENTS.map((m) => m.year)).toEqual([...MOMENTS.map((m) => m.year)].sort((a, b) => a - b));
  });
});
