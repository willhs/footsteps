/** @jest-environment node */
// The accessibility rules in `pnpm lint` (.eslintrc.json): that they flag what they are there for, and that nothing turns
// them off wholesale. They see our own components only as what `settings.jsx-a11y.components` there says they draw, so an
// icon missing from it would pass for a button's name.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as icons from '@/components/ui/icons';

const ROOT = path.join(__dirname, '..');
const ESLINT = path.join(ROOT, 'node_modules/eslint/bin/eslint.js');
/** A lint run loads the Next and TypeScript rules, which is slow on a busy machine. */
const LINT_TIMEOUT_MS = 180_000;

/** The rules broken on each line of `lines`, as `next lint` sees a component made of them. */
function broken(lines: string[]): string[][] {
  const source = ['export default () => (', '<>', ...lines, '</>', ');', ''].join('\n');
  const run = spawnSync(process.execPath, [ESLINT, '--stdin', '--stdin-filename', 'components/Planted.tsx', '--format', 'json'], {
    cwd: ROOT,
    input: source,
    encoding: 'utf8',
    env: { ...process.env, ESLINT_USE_FLAT_CONFIG: 'false' },
  });
  if (!run.stdout) throw new Error(run.stderr);
  const [{ messages }] = JSON.parse(run.stdout) as [{ messages: { line: number; ruleId: string }[] }];
  return lines.map((_, i) => messages.filter((m) => m.line === i + 3).map((m) => m.ruleId));
}

test(
  'lint flags a control without a name, a click a keyboard cannot make and an image without alt text',
  () => {
    const names = [...Object.keys(icons), 'Icon'];
    const found = broken([
      ...names.map((name) => `<button type="button" onClick={alert}><${name} /></button>`),
      '<div onClick={alert}>open</div>',
      '<img src="/x.png" />',
      '<button type="button" onClick={alert} aria-label="Close"><CloseIcon /></button>',
    ]);
    const unnamed = found.slice(0, names.length).map((rules, i) => [names[i], rules.includes('jsx-a11y/control-has-associated-label')]);
    expect(unnamed).toEqual(names.map((name) => [name, true]));
    const [click, image, named] = found.slice(names.length);
    expect(click).toContain('jsx-a11y/click-events-have-key-events');
    expect(image).toContain('jsx-a11y/alt-text');
    expect(named.filter((rule) => rule.startsWith('jsx-a11y/'))).toEqual([]);
  },
  LINT_TIMEOUT_MS,
);

test('no comment turns the rules off for more than a line, or without saying which', () => {
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '*.ts', '*.tsx', '*.js', '*.mjs'], { cwd: ROOT, encoding: 'utf8' })
    .split('\n')
    .filter((file) => file && file !== path.relative(ROOT, __filename));
  expect(files.length).toBeGreaterThan(100);
  const blanket = files.flatMap((file) =>
    [...readFileSync(path.join(ROOT, file), 'utf8').matchAll(/eslint-disable(-next-line|-line)?([^\n]*?)(?=--|\*\/|\n|$)/g)]
      .filter(([, oneLine, rules]) => !rules.trim() || (!oneLine && rules.includes('jsx-a11y')))
      .map((match) => `${file}: ${match[0]}`),
  );
  expect(blanket).toEqual([]);
});
