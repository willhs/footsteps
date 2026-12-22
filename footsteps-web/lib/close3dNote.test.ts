import { close3dNote } from './close3dNote';

test('the note says the surface is imagined only when ?ground=1 is on', () => {
  expect(close3dNote().label).toBe('3D: ground measured');
  expect(close3dNote({ ground: true }).label).toBe('3D: ground measured, surface imagined');
  expect(close3dNote({ ground: true }).title).toMatch(/modelled/);
  expect(close3dNote({ ground: true }).title).toMatch(/imagined/);
  expect(close3dNote().title).not.toMatch(/imagined/);
  expect(close3dNote({ fields: true }).label).toBe('3D: ground measured, fields and paths imagined');
  expect(close3dNote({ ground: true, fields: true }).label).toBe('3D: ground measured, surface and fields and paths imagined');
  expect(close3dNote({ fields: true }).title).toMatch(/HYDE's cropland in the cell/);
});

test("with rivers on the hover text says they are today's courses, and the label stays", () => {
  expect(close3dNote({ rivers: true }).title).toMatch(/Rivers are today's measured courses, not the past's/);
  expect(close3dNote({ rivers: true }).label).toBe(close3dNote().label);
  expect(close3dNote().title).not.toMatch(/Rivers/);
});

test('the note says the weather is imagined only when ?weather=1 is on', () => {
  expect(close3dNote({ weather: true }).label).toBe('3D: ground measured, weather imagined');
  expect(close3dNote({ ground: true, weather: true }).label).toBe('3D: ground measured, surface and weather imagined');
  expect(close3dNote({ weather: true }).title).toMatch(/Cloud shadows and wind are imagined/);
  expect(close3dNote({ weather: true }).title).toMatch(/rainfall/);
});

test('the note says the herds are imagined, and that only the animals are from the food table', () => {
  expect(close3dNote({ herds: true }).label).toBe('3D: ground measured, herds imagined');
  expect(close3dNote({ herds: true }).title).toMatch(/food table \(modelled\).*invented/);
});

test('the note says wild herds are imagined, and stops saying there are no wild animals', () => {
  expect(close3dNote({ wild: true }).label).toBe('3D: ground measured, wild herds imagined');
  expect(close3dNote({ wild: true }).title).toMatch(/natural ranges.*\(modelled\).*invented/);
  expect(close3dNote({ herds: true, wild: true }).title).not.toMatch(/No wild animals/);
});
