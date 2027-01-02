import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cameraZoomFor, clampZoom, pinchZoom, ZOOM_STEP } from './camera-zoom.ts';

test('clampZoom keeps the level between 0 and 1', () => {
  assert.equal(clampZoom(-0.3), 0);
  assert.equal(clampZoom(1.4), 1);
  assert.equal(clampZoom(0.1 + 0.2), 0.3);
  assert.equal(clampZoom(NaN), 0);
});

test('five button taps reach the end and come back to exactly zero', () => {
  let z = 0;
  for (let i = 0; i < 5; i++) z = clampZoom(z + ZOOM_STEP);
  assert.equal(z, 1);
  for (let i = 0; i < 5; i++) z = clampZoom(z - ZOOM_STEP);
  assert.equal(z, 0);
});

test('pinching out zooms in, pinching back returns to the start', () => {
  assert.ok(pinchZoom(0, 100, 200) > 0);
  assert.ok(pinchZoom(0.5, 200, 100) < 0.5);
  assert.equal(pinchZoom(0.4, 150, 150), 0.4);
  assert.equal(pinchZoom(0, 100, 500), 1);
  assert.equal(pinchZoom(0.4, 0, 150), 0.4);
});

test('iOS stays near 5x even when the device allows 123x', () => {
  const factor = Math.pow(123, cameraZoomFor(1, 'ios'));
  assert.ok(factor > 4 && factor < 6, String(factor));
});

test('Android reacts to the first button tap and stays usable at the end', () => {
  const ratio = (level: number) => Math.max(1, cameraZoomFor(level, 'android') * 10);
  assert.equal(cameraZoomFor(0, 'android'), 0);
  assert.ok(ratio(ZOOM_STEP) > 1.2);
  assert.ok(ratio(1) <= 5.01);
});
