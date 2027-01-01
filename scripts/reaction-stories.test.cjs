const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), 'utf8');
const locales = ['es', 'en', 'pl'].map((lang) => [lang, JSON.parse(read('i18n', 'locales', `${lang}.json`)).backstage]);
const cards = [...read('constants', 'ReactionCard.ts').matchAll(/^ {4}type: '([A-Z_]+)'/gm)].map((match) => match[1]);
const photos = read('constants', 'reactionImages.ts');
const NAMES = ['holder', 'target', 'leader', 'recipient'];

test('cada Reaction Card tiene foto y tres titulares en los tres idiomas', () => {
  assert.equal(cards.length, 13);
  for (const card of cards) {
    assert.match(photos, new RegExp(`\\b${card}: '`), `falta la foto de ${card}`);
    for (const [lang, backstage] of locales) {
      assert.equal(backstage.stories[card]?.length, 3, `${lang}.${card}`);
    }
  }
});

test('los titulares solo usan nombres de jugadores que el servidor envía', () => {
  for (const [lang, backstage] of locales) {
    for (const [card, stories] of Object.entries(backstage.stories)) {
      for (const story of stories) {
        for (const [, name] of story.matchAll(/\{\{(\w+)\}\}/g)) {
          assert.ok(NAMES.includes(name), `${lang}.${card}: ${name}`);
        }
      }
    }
  }
});
