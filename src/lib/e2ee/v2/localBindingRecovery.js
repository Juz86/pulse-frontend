// A successfully authenticated account may replace only the current device's
// local E2EE material after a reinstall, upgrade or cleared app storage.
export function isRecoverableLocalBindingFailure(error) {
  const code = String(error?.code || error?.message || '');
  if ([
    'e2ee_local_device_binding_failed',
    'e2ee_local_device_binding_missing',
    'e2ee_local_identity_invalid',
    'e2ee_local_identity_load_failed',
    'e2ee_local_identity_version_unsupported',
  ].includes(code)) return true;

  // A native registration from an earlier app release can no longer match the
  // current protocol contract after an update. It contains no user content;
  // clear only this device's local material and register a fresh binding.
  return error?.name === 'V2ContractValidationError'
    || code === 'Ongeldig pulse_e2ee_v2-contract.';
}
