import { getNativeSystemBarOverlap } from './nativeNavigation';

const mockGetSystemBarOverlap = jest.fn();

jest.mock('@capacitor/core', () => ({
  Capacitor: { getPlatform: () => 'android' },
  registerPlugin: () => ({ getSystemBarOverlap: (...args) => mockGetSystemBarOverlap(...args) }),
}));
jest.mock('../lib/platform/runtime', () => ({ isNativePulseEnvironment: () => true }));

describe('getNativeSystemBarOverlap', () => {
  afterEach(() => mockGetSystemBarOverlap.mockReset());

  test.each([0, 40])('returns the measured right overlap of %i px', async (right) => {
    mockGetSystemBarOverlap.mockResolvedValue({ top: 24, bottom: 0, right });
    await expect(getNativeSystemBarOverlap()).resolves.toEqual({ top: 24, bottom: 0, right });
  });

  test('preserves compatibility with older native versions without a right inset', async () => {
    mockGetSystemBarOverlap.mockResolvedValue({ top: 24, bottom: 0 });
    await expect(getNativeSystemBarOverlap()).resolves.toEqual({ top: 24, bottom: 0 });
  });

  test('returns null when the native insets are unavailable', async () => {
    mockGetSystemBarOverlap.mockRejectedValue(new Error('not ready'));
    await expect(getNativeSystemBarOverlap()).resolves.toBeNull();
  });
});
