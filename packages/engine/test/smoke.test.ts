import { expect, it } from 'bun:test';
import { VERSION } from '../src/index';

// Placeholder so `bun test` has something to run. Delete once you add real tests.
it('loads the engine entry point', () => {
  expect(VERSION).toBeString();
});
