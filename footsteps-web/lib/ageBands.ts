// The ages at which what a person does, wears and is called changes: the one owner. The routine (lib/routine.ts), the people
// generated, their looks and their footwear ask here; lib/guards/routineRules.test.ts fails on an age compared with one of these
// numbers anywhere else. Editorial bands, not findings. No imports, so any module can ask.

/** Under this age a person is an infant: kept at the hearth with their family. */
const INFANT_UNDER = 5;
/** Under this a child (infants too): plays rather than going out. */
const CHILD_UNDER = 13;
/** From this age an elder: stays near home. */
export const ELDER_FROM = 55;

export const isInfant = (age: number): boolean => age < INFANT_UNDER;
export const isChild = (age: number): boolean => age < CHILD_UNDER;
export const isElder = (age: number): boolean => age >= ELDER_FROM;
