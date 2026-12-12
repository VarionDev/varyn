const required = [
  ['VARYN_UPDATER_PUBLIC_KEY', 'repository variable'],
  ['TAURI_SIGNING_PRIVATE_KEY', 'Actions secret'],
  ['TAURI_SIGNING_PRIVATE_KEY_PASSWORD', 'Actions secret'],
];
const missing = required.filter(([name]) => !process.env[name]?.trim());
if (missing.length) {
  throw new Error(`Missing updater signing configuration: ${missing.map(([name, type]) => `${name} (${type})`).join(', ')}. See .github/RELEASE.md.`);
}
console.log('Updater signing configuration is present.');
