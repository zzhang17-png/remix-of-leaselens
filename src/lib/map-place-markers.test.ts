import { expect, it } from 'vitest';
import { destinationPopupHtml, placeDistanceLabel, placeMarkerSize, placeMarkerSvg } from './map-place-markers';

const PIN_FILL = '#E8C36B';
const PIN_EDGE = '#5C4526';

it('gives every nearby place the same pin with no name baked into the icon', () => {
  const svg = placeMarkerSvg(PIN_FILL, PIN_EDGE);
  expect(svg).toContain(`fill="${PIN_FILL}"`);
  expect(svg).toContain(`stroke="${PIN_EDGE}"`);
  expect(svg).not.toContain('<text');
  expect(placeMarkerSize()).toEqual({ width: 30, height: 40, anchorX: 15, anchorY: 38 });
});

it('shows the place name and calculated distance only in the click popup', () => {
  const html = destinationPopupHtml({ id: 'wf', name: 'Whole Foods Market', address: '475 S Lake Ave', latitude: 34.145, longitude: -118.25, distanceMi: 0.345 });
  expect(html).toContain('Whole Foods Market');
  expect(html).toContain('0.3 miles away');
  expect(html).toContain('475 S Lake Ave');
});

it('never invents a distance when none was calculated', () => {
  expect(placeDistanceLabel(undefined)).toBe('Distance unavailable');
  expect(placeDistanceLabel(Number.NaN)).toBe('Distance unavailable');
  expect(destinationPopupHtml({ id: 'x', name: 'Corner Cafe', address: '1 Main St', latitude: 34, longitude: -118 })).toContain('Distance unavailable');
});

it('escapes provider-supplied place text in the popup', () => {
  const html = destinationPopupHtml({ id: 'x', name: 'Bob &amp Co <b>Market</b>', address: '1 & Main', latitude: 34, longitude: -118, distanceMi: 1 });
  expect(html).not.toContain('<b>');
  expect(html).toContain('&lt;b&gt;');
  expect(html).toContain('1 &amp; Main');
});
