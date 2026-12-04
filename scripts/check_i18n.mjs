// Checks that every text file exists in both languages with the same keys, and that no key is defined twice.
// Usage: node scripts/check_i18n.mjs
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const i18nDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'js', 'i18n');
const languages = ['en', 'es'];
const keysByLanguage = {};
let problems = 0;

// Reads one text file and returns the keys it defines.
function readKeys(language, fileName) {
  const dict = {};
  const sandbox = { I18N: { dict: { [language]: dict } } };
  vm.runInNewContext(fs.readFileSync(path.join(i18nDir, language, fileName), 'utf8'), sandbox);
  return Object.keys(dict);
}

for (const language of languages) {
  keysByLanguage[language] = {};
  for (const fileName of fs.readdirSync(path.join(i18nDir, language)).sort()) {
    keysByLanguage[language][fileName] = readKeys(language, fileName);
  }
}

// Every class file must be listed in js/class_manifest.js, or its texts would never load.
const manifestSource = fs.readFileSync(path.join(i18nDir, '..', 'class_manifest.js'), 'utf8');
const manifestIds = [...manifestSource.matchAll(/\{ id: '(\w+)'/g)].map(match => match[1]);
for (const language of languages) {
  for (const fileName of Object.keys(keysByLanguage[language])) {
    const id = fileName.replace(/\.js$/, '');
    if (id !== 'common' && !manifestIds.includes(id)) {
      console.log(language + '/' + fileName + ' is not listed in js/class_manifest.js');
      problems++;
    }
  }
}

const allFileNames = new Set(languages.flatMap(language => Object.keys(keysByLanguage[language])));
for (const fileName of allFileNames) {
  const [enKeys, esKeys] = languages.map(language => keysByLanguage[language][fileName]);
  if (!enKeys || !esKeys) {
    console.log(fileName + ': exists only in ' + (enKeys ? 'en' : 'es'));
    problems++;
    continue;
  }
  for (const key of enKeys.filter(key => !esKeys.includes(key))) {
    console.log(fileName + ': "' + key + '" is missing in es');
    problems++;
  }
  for (const key of esKeys.filter(key => !enKeys.includes(key))) {
    console.log(fileName + ': "' + key + '" is missing in en');
    problems++;
  }
}

for (const language of languages) {
  const owner = {};
  for (const [fileName, keys] of Object.entries(keysByLanguage[language])) {
    for (const key of keys) {
      if (owner[key]) {
        console.log(language + ': "' + key + '" is in both ' + owner[key] + ' and ' + fileName);
        problems++;
      }
      owner[key] = fileName;
    }
  }
}

console.log(problems ? problems + ' problem(s)' : 'i18n OK');
process.exit(problems ? 1 : 0);
