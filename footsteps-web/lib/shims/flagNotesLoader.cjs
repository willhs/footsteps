// Webpack loader for lib/flagRegistry.js (next.config.js): leaves out each flag's notes (`what`, `doc`, `reviewed`), which only
// people and tests read, so visitors do not download them (about 2 KiB gzipped on the first load). lib/flagNotes.test.ts.
const NOTE = /\s*\b(?:what|doc|reviewed):\s*(?:'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"),?/g;

module.exports = (source) => source.replace(NOTE, '');
