import fs from 'fs/promises';
import Logger from '../common/Logger';

let manifest: Record<string, string> = {};

export async function updateManifest() {
  try {
    manifest = JSON.parse(await fs.readFile('../client/manifest.json', {
      encoding: 'utf8'
    }));
  } catch (e) {
    // There's only one log call in this file and it will only be called once, so use static method instead of creating new Logger instance
    Logger.error('Manifest', 'Unable to open client manifest. Ensure that your working directory ' +
      'is the "server" directory and that the "client" directory has not been moved.', e);
  }
}

export async function getManifest() {
  if (Object.keys(manifest).length === 0) {
    await updateManifest();
  }

  return manifest;
}
