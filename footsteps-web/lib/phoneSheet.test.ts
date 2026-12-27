import { DRAG_TO_SNAP_PX, snapAfterDrag, snapAfterTap, snapForCard } from './phoneSheet';

describe('phone sheet heights', () => {
  it('a drag moves one step the way it went, and stops at the ends', () => {
    expect(snapAfterDrag('peek', -DRAG_TO_SNAP_PX)).toBe('half');
    expect(snapAfterDrag('half', -300)).toBe('full');
    expect(snapAfterDrag('full', -300)).toBe('full');
    expect(snapAfterDrag('full', 90)).toBe('half');
    expect(snapAfterDrag('peek', 90)).toBe('peek');
  });

  it('a wobbly tap is not a drag', () => {
    expect(snapAfterDrag('half', DRAG_TO_SNAP_PX - 1)).toBe('half');
  });

  it('tapping goes round: peek, half, full, peek', () => {
    expect(snapAfterTap('peek')).toBe('half');
    expect(snapAfterTap('half')).toBe('full');
    expect(snapAfterTap('full')).toBe('peek');
  });

  it('a place opens at its first lines, a person at half; neither shrinks the sheet; closing gives the map back', () => {
    expect(snapForCard('peek', 'short')).toBe('peek');
    expect(snapForCard('peek', 'tall')).toBe('half');
    expect(snapForCard('full', 'short')).toBe('full');
    expect(snapForCard('full', 'none')).toBe('peek');
  });
});
