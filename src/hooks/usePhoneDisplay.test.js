import { isPhoneDisplay, isTabletLandscape } from './usePhoneDisplay';

describe('phone screen detection', () => {
  test.each([{ width: 384, height: 800 }, { width: 800, height: 384 }])('recognises a phone in either orientation', (screen) => {
    expect(isPhoneDisplay(screen, true)).toBe(true);
  });
  test.each([{ width: 800, height: 1280 }, { width: 1280, height: 800 }, { width: 600, height: 960 }])('keeps tablets on their existing search layout', (screen) => {
    expect(isPhoneDisplay(screen, true)).toBe(false);
  });
  test('does not apply the phone layout to a desktop pointer or an unknown screen', () => {
    expect(isPhoneDisplay({ width: 384, height: 800 }, false)).toBe(false);
    expect(isPhoneDisplay({ width: 0, height: 0 }, true)).toBe(false);
  });
});

describe('physical tablet orientation', () => {
  test('uses the screen orientation rather than the keyboard-reduced viewport', () => {
    expect(isTabletLandscape({ width: 1280, height: 800, orientation: { type: 'landscape-primary' } }, true)).toBe(true);
    expect(isTabletLandscape({ width: 800, height: 1280, orientation: { type: 'portrait-primary' } }, true)).toBe(false);
  });
  test('does not classify a phone or desktop as a landscape tablet', () => {
    expect(isTabletLandscape({ width: 900, height: 400, orientation: { type: 'landscape-primary' } }, true)).toBe(false);
    expect(isTabletLandscape({ width: 1280, height: 800 }, false)).toBe(false);
  });
});
