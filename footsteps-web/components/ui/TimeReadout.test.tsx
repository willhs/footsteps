import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { MOMENTS, momentAt } from '@/lib/moments';
import TimeReadout from './TimeReadout';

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
