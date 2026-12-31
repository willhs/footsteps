// Only lib/address.ts reads or writes the page's address (docs/ops/shared-links.md). Past mistake: five files did, each with its
// own rounding and fallbacks, so a link could open another view than the one it was copied from.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const WEB = path.resolve(__dirname, '../..');
const ADDRESS = 'lib/address.ts';
/** It parses the query string it is handed. */
const PARSER = 'lib/flags.ts';

/** `location` members that are the address, the whole of `history`, and the two ways to follow them. */
const LOCATION = new Set(['search', 'href', 'hash', 'assign', 'replace']);

/** The places in a source file's code that touch the address. Comments and strings do not count. */
function touches(file: string, text: string): string[] {
  const found: string[] = [];
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const named = (node: ts.Node, name: string) =>
    (ts.isIdentifier(node) && node.text === name) || (ts.isPropertyAccessExpression(node) && node.name.text === name);
  const visit = (node: ts.Node) => {
    const access = ts.isPropertyAccessExpression(node);
    const hit =
      (access && named(node.expression, 'location') && LOCATION.has(node.name.text)) ||
      (access && named(node.expression, 'history')) ||
      (ts.isNewExpression(node) && named(node.expression, 'URLSearchParams') && file !== PARSER) ||
      (ts.isStringLiteralLike(node) && node.text === 'popstate');
    if (hit) found.push(`${file}: ${node.getText(source)}. Read and write the address in ${ADDRESS}.`);
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

function sources(dir: string): string[] {
  return fs.readdirSync(path.join(WEB, dir), { withFileTypes: true }).flatMap((e) => {
    const file = `${dir}/${e.name}`;
    if (e.isDirectory()) return sources(file);
    return /\.(ts|tsx|js)$/.test(e.name) && !/\.(test|testkit)\.tsx?$/.test(e.name) && file !== ADDRESS ? [file] : [];
  });
}

it('has nothing else touching the address', () => {
  const files = ['app', 'components', 'lib'].flatMap(sources);
  expect(files.length).toBeGreaterThan(200);
  expect(files.flatMap((file) => touches(file, fs.readFileSync(path.join(WEB, file), 'utf8')))).toEqual([]);
});

it.each([
  'const q = window.location.search;',
  "window.history.replaceState(null, '', url);",
  "history.pushState(null, '', url);",
  'location.assign(url);',
  'new URLSearchParams(q).get("year");',
  "window.addEventListener('popstate', go);",
])('sees %s', (code) => {
  expect(touches('x.ts', code)).toHaveLength(1);
});

it('leaves a reload, the path and words about the address alone', () => {
  expect(touches('x.ts', "window.location.reload(); if (location.pathname === '/about') {} // history.back()")).toEqual([]);
});

// The map reads the address once for each page load (lib/flags.ts). A navigation inside the app would draw it again without
// one, from the reading of an address since left, so every way to another page is a plain <a> or `openAddress`.
/** Next's ways to change the page without loading it. */
const IN_APP = /^next\/(link|router|navigation)$/;

function inApp(file: string, text: string): string[] {
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteralLike(node) && IN_APP.test(node.text)) found.push(`${file}: ${node.text}. Link with a plain <a>: the map reads the address once a page load.`);
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true));
  return found;
}

it('reaches the map only by loading a page', () => {
  expect(['app', 'components', 'lib'].flatMap(sources).flatMap((file) => inApp(file, fs.readFileSync(path.join(WEB, file), 'utf8')))).toEqual([]);
});

it.each(["import Link from 'next/link';", "import { useRouter } from 'next/navigation';", "const router = require('next/router');"])('sees %s', (code) => {
  expect(inApp('x.tsx', code)).toHaveLength(1);
});
