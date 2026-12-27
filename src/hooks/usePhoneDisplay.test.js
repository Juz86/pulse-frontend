import { isPhoneDisplay } from './usePhoneDisplay';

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
