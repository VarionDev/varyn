import { readFile, writeFile } from 'node:fs/promises';

const configPath = new URL('../../app/src-tauri/tauri.conf.json', import.meta.url);
const publicKey = process.env.VARYN_UPDATER_PUBLIC_KEY;
if (!publicKey) throw new Error('Set the VARYN_UPDATER_PUBLIC_KEY repository variable before publishing a release.');
const config = JSON.parse(await readFile(configPath, 'utf8'));
config.plugins.updater.pubkey = publicKey;
const thumbprint = process.env.VARYN_WINDOWS_CERTIFICATE_THUMBPRINT;
if (thumbprint) {
  config.bundle.windows = { ...config.bundle.windows, certificateThumbprint: thumbprint, digestAlgorithm: 'sha256', timestampUrl: 'http://timestamp.digicert.com' };
}
await writeFile(configPath, `${JSON.stringify(config, null, 2)}\n`);
