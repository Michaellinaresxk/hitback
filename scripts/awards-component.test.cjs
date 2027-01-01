const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const modalPath = path.join(root, 'components', 'game', 'GameEndModal.tsx');
const es = JSON.parse(fs.readFileSync(path.join(root, 'i18n', 'locales', 'es.json'), 'utf8'));
const en = JSON.parse(fs.readFileSync(path.join(root, 'i18n', 'locales', 'en.json'), 'utf8'));
const pl = JSON.parse(fs.readFileSync(path.join(root, 'i18n', 'locales', 'pl.json'), 'utf8'));
const source = fs.readFileSync(modalPath, 'utf8');
const config = fs.readFileSync(path.join(root, 'constants', 'awards.ts'), 'utf8');

test('GameEndModal usa claves i18n de awards y no texto hardcodeado', () => {
  assert.match(source, /awards\.sectionTitle/);
  assert.match(source, /awards\.\$\{id\}\.title/);
  assert.match(source, /awards\.\$\{id\}\.quote/);
  // No hardcoded award titles from spec
  for (const title of ['Salón de la Fama', 'Músico del Metro', 'Demasiado Rock & Roll']) {
    assert.equal(source.includes(title), false, `title hardcodeado: ${title}`);
  }
});

test('GameEndModal tiene fallback para awardId desconocido', () => {
  assert.match(source, /FALLBACK_AWARD_ID/);
  assert.match(config, /FALLBACK_AWARD_ID = 'METRO_MUSICIAN'/);
  assert.match(source, /AWARD_EMOJI\[rawId\] \? rawId : FALLBACK_AWARD_ID/);
});

test('emoji map cubre todos los premios definidos en locales', () => {
  const awardIds = Object.keys(es.awards).filter((k) => k !== 'sectionTitle');
  for (const id of awardIds) {
    assert.match(config, new RegExp(`\\b${id}: '`), `falta el emoji de ${id}`);
  }
  // same keys across locales
  assert.deepEqual(Object.keys(es.awards).sort(), Object.keys(en.awards).sort());
  assert.deepEqual(Object.keys(es.awards).sort(), Object.keys(pl.awards).sort());
});
