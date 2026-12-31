// node --test tools/video/test/publish.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { goesTo } from '../publish.mjs';
test('Instagram gets the highlights film, not the single-story video', () => {
  delete process.env.SHORT_INSTAGRAM;
  assert.equal(goesTo('instagram', 'shorts'), false);
  assert.equal(goesTo('instagram', 'highlights'), true);
  assert.equal(goesTo('youtube', 'shorts'), true);
  assert.equal(goesTo('youtube', 'highlights'), true);
});
test('on a day without a highlights film the single-story video can go out as the Reel', () => {
  process.env.SHORT_INSTAGRAM = 'on'; assert.equal(goesTo('instagram', 'shorts'), true); delete process.env.SHORT_INSTAGRAM;
});
