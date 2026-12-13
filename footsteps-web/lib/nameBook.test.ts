import fs from 'node:fs';
import path from 'node:path';
import { NameBook } from './nameBook';
import type { Named } from './nameId';
import type { NameData } from './names';
import type { WrittenName } from './scripts';

const asset = (file: string) => JSON.parse(fs.readFileSync(path.resolve(__dirname, '../public', file), 'utf8'));
const data: NameData = { sounds: asset('names/sounds.json'), expansions: asset('languages/expansions.json') };

const person = (lon: number, lat: number, member = 0): Named => ({ kind: 'person', home: [lon, lat], member });
const UR = person(46.1, 30.96); // cuneiform from 2900 BCE
const TOKYO = person(139.7, 35.7);
const TAHITI = person(-149.5, -17.6);
const NAIROBI = person(36.8, -1.3);

/** A book whose fonts arrive when the test says so. */
function book(draws = true) {
  const asked: WrittenName[] = [];
  const load = jest.fn((written: WrittenName) => {
    asked.push(written);
    return Promise.resolve(draws ? written.inScript : null);
  });
  return { names: new NameBook(data, load), load, asked };
}
const fontsIn = () => new Promise((resolve) => setTimeout(resolve, 10));

describe('the name book', () => {
  it('gives the same name for the same place, and another to the next person', () => {
    const a = book().names.name(UR, -2000);
    expect(book().names.name(UR, -2000).roman).toBe(a.roman);
    expect(book().names.name(person(46.1, 30.96, 1), -2000).roman).not.toBe(a.roman);
  });

  it('shows Latin letters until the font is in, then the script too, and fetches nothing just to look', async () => {
    const { names, load } = book();
    const heard = jest.fn();
    names.subscribe(heard);
    expect(names.name(UR, -2000).script).toBeNull();
    expect(load).not.toHaveBeenCalled();
    names.show(UR, -2000);
    names.show(UR, -2000);
    expect(load).toHaveBeenCalledTimes(1);
    expect(names.name(UR, -2000).script).toBeNull();
    await fontsIn();
    expect(heard).toHaveBeenCalledTimes(1);
    expect(names.version()).toBe(1);
    expect(names.name(UR, -2000).script?.code).toBe('Xsux');
  });

  it('keeps the Latin letters where the browser cannot draw the script, and says so', async () => {
    const { names } = book(false);
    names.show(UR, -2000);
    await fontsIn();
    const shown = names.name(UR, -2000);
    expect(shown.script).toBeNull();
    expect(shown.notes.join(' ')).toContain('cannot draw it');
  });

  it('cites the dates of a script it claims was in use', () => {
    const shown = book().names.name(UR, -2000);
    expect(shown.claim).toBe('Cuneiform in use here then');
    expect(shown.notes.join(' ')).toContain('2900 BC');
    expect(shown.notes[0]).toMatch(/^Name imagined\. Its sounds are modelled: /);
  });

  it('does not call Uruk unwritten before cuneiform could spell a name', () => {
    const shown = book().names.name(UR, -3000);
    expect(shown.claim).toBe('Proto-cuneiform used here then; not drawn yet');
    expect(shown.script).toBeNull();
  });

  it('says nobody wrote where nobody did, and fetches no font', () => {
    const { names, load } = book();
    names.show(TAHITI, 1200);
    expect(names.name(TAHITI, 1200).claim).toBe('no writing known here then');
    expect(load).not.toHaveBeenCalled();
  });

  it('goes on writing in today’s scripts after 1900, and calls a missing row a gap, not a lack of writing', async () => {
    const { names } = book();
    names.show(TOKYO, 2000);
    await fontsIn();
    expect(names.name(TOKYO, 2000).script?.code).toBe('Hira');
    expect(names.name(NAIROBI, 2000).claim).toBe('script not in our table');
    expect(names.name(NAIROBI, 1200).claim).toBe('no writing known here then');
  });
});
