const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'utils', 'roomCode.ts'), 'utf8');
const compiled = { exports: {} };
new Function('exports', ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText)(compiled.exports);
const { roomCodeFromQr } = compiled.exports;

test('lee el código del QR de la tele', () => {
  assert.equal(roomCodeFromQr('https://hitback.example/join?code=ABC234'), 'ABC234');
  assert.equal(roomCodeFromQr('http://192.168.1.10:5173/join?x=1&code=abc234&y=2'), 'ABC234');
});

test('rechaza cartas y otros QR', () => {
  for (const data of ['HITBACK_PC_REPLAY_001', 'https://example.com', 'https://x.test/join?code=', 'https://x.test/join?code=ABC2345', '']) {
    assert.equal(roomCodeFromQr(data), null, data);
  }
});

test('los textos nuevos existen en los tres idiomas', () => {
  for (const lang of ['es', 'en', 'pl']) {
    const locale = JSON.parse(fs.readFileSync(path.join(root, 'i18n', 'locales', `${lang}.json`), 'utf8'));
    for (const key of ['hint', 'scan', 'cameraPermission', 'invalidQr', 'scanInstruction']) assert.ok(locale.setupGame.room[key], `${lang} ${key}`);
    assert.ok(locale.streaming.playAgain, `${lang} playAgain`);
  }
});
