import { overwriteSecrets, type SecretStore } from './secure-storage';

/** Goes away with the app when the app is deleted. */
export interface InstallMarker {
  exists: () => boolean;
  write: () => void;
}

/**
 * iOS keeps the Keychain of an app that was deleted. Somebody who installs it again, maybe on a
 * phone that was sold, must not be signed in as the person before. So the first start of an
 * installation throws away what it finds.
 */
export function forgetOldInstallation(secrets: SecretStore, marker: InstallMarker): void {
  try {
    if (marker.exists()) return;
    overwriteSecrets(secrets);
    // Last: when the app stops before this, the next start does it again.
    marker.write();
  } catch {
    // Storage does not work right now. The marker is not there, so the next start tries again.
  }
}
