import { readFile } from 'node:fs/promises';

const root = new URL('../../', import.meta.url);
const cargo = await readFile(new URL('Cargo.toml', root), 'utf8');
const cargoVersion = cargo.match(/\[workspace\.package\][\s\S]*?\nversion\s*=\s*"([^"]+)"/)?.[1];
const packageJson = JSON.parse(await readFile(new URL('app/package.json', root), 'utf8'));
const packageLock = JSON.parse(await readFile(new URL('app/package-lock.json', root), 'utf8'));
const tauri = JSON.parse(await readFile(new URL('app/src-tauri/tauri.conf.json', root), 'utf8'));
const versions = [cargoVersion, packageJson.version, packageLock.version, packageLock.packages?.['']?.version, tauri.version];
if (versions.some((version) => !version) || new Set(versions).size !== 1) {
  throw new Error(`Release version mismatch: ${versions.join(', ')}`);
}
const expectedTag = `v${cargoVersion}`;
if (process.env.GITHUB_REF_NAME && process.env.GITHUB_REF_NAME !== expectedTag) {
  throw new Error(`Tag ${process.env.GITHUB_REF_NAME} does not match app version ${expectedTag}.`);
}
console.log(`Release version ${cargoVersion} is consistent.`);
