/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('keeps game styles out of src/index.css', () => {
  const games = readdirSync('src/games', { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const css = readFileSync('src/index.css', 'utf8');
  const sections = [...css.matchAll(/\/\* (.+?) \*\//g)]
    .map((m) => slug(m[1]))
    .filter((s) => games.some((g) => s.startsWith(g)));
  expect(sections, 'move to src/games/<game>/<game>.css').toEqual([]);
});
