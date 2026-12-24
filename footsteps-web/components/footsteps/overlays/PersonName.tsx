// A person's imagined name on their card, with their village's when they live in one. The card says the name is imagined and
// what is claimed about writing; the ⓘ notes (`nameNotes`) say where the sounds came from and cite the script's dates.
import { useEffect } from 'react';
import type { NameBook, ShownName } from '@/lib/nameBook';
import { personNamed, type Named } from '@/lib/nameId';
import { OTHER_HUMANS } from '@/lib/otherHumans';
import { scriptFontStack } from '@/lib/scriptFonts';
import { useNameVersion } from '../hooks/useNameBook';
import type { Person } from '../layers/peopleGen';
import { UnitKind } from '../layers/units';

const villageOf = (person: Person): Named | null =>
  person.groupKind === UnitKind.Village && !person.kindOfHuman ? { kind: 'village', home: person.home } : null;

/** What is imagined, modelled and sourced about the names on a person's card. */
export function nameNotes(book: NameBook | null, person: Person, year: number): string[] {
  if (!book) return [];
  const kind = person.kindOfHuman && OTHER_HUMANS.find((h) => h.id === person.kindOfHuman);
  return [
    ...(kind ? [`Nothing is known of how ${kind.name} spoke, or whether they used names.`] : []),
    ...book.name(personNamed(person), year).notes,
    ...(villageOf(person) ? ['The village’s name is imagined the same way.'] : []),
  ];
}

function Written({ name }: { name: ShownName }) {
  return (
    <>
      {name.script && (
        <bdi className="mr-1.5 font-normal" style={{ fontFamily: scriptFontStack(name.script.code) }}>
          {name.script.text}
        </bdi>
      )}
      {name.roman}
    </>
  );
}

export default function PersonName({ book, person, year }: { book: NameBook | null; person: Person; year: number }) {
  useNameVersion(book);
  const who = personNamed(person);
  const village = villageOf(person);
  useEffect(() => {
    if (!book) return;
    book.show(who, year);
    if (village) book.show(village, year);
  });
  if (!book) return null;
  const name = book.name(who, year);
  return (
    <div className="mb-1" data-testid="person-name">
      <p className="ov-title text-[var(--ov-warm)]">
        <Written name={name} />
      </p>
      <p className="ov-note text-[var(--ov-text-3)]">Imagined name · {name.claim}</p>
      {village && (
        <p className="ov-note text-[var(--ov-text-2)]">
          Village: <Written name={book.name(village, year)} />
        </p>
      )}
    </div>
  );
}
