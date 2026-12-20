import { isRecoverableE2eeBackendFailure } from '../lib/e2ee/v2/backendRecovery';
import { isRecoverableLocalBindingFailure } from '../lib/e2ee/v2/localBindingRecovery';

describe('isRecoverableE2eeBackendFailure', () => {
  test.each([
    [new TypeError('Failed to fetch')],
    [Object.assign(new Error('service unavailable'), { status: 503 })],
    [Object.assign(new Error('offline'), { status: 0 })],
  ])('accepts temporary network failures', (error) => {
    expect(isRecoverableE2eeBackendFailure(error)).toBe(true);
  });

  test.each([
    [Object.assign(new Error('unauthorized'), { status: 401 })],
    [Object.assign(new Error('identity changed'), { status: 409 })],
    [Object.assign(new Error('forbidden'), { status: 403 })],
  ])('does not retry security or authorization failures', (error) => {
    expect(isRecoverableE2eeBackendFailure(error)).toBe(false);
  });
});

describe('isRecoverableLocalBindingFailure', () => {
  test.each([
    [Object.assign(new Error('e2ee_local_device_binding_failed'), { code: 'e2ee_local_device_binding_failed' })],
    [Object.assign(new Error('Ongeldig pulse_e2ee_v2-contract.'), { name: 'V2ContractValidationError' })],
  ])('accepts stale local device state after an update', (error) => {
    expect(isRecoverableLocalBindingFailure(error)).toBe(true);
  });

  test('does not accept an unrelated authorization failure', () => {
    expect(isRecoverableLocalBindingFailure(Object.assign(new Error('forbidden'), { status: 403 })))
      .toBe(false);
  });
});
