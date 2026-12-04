// The one list of classes. A new class adds one line here and creates its files; index.html never changes.
// code: script with the class (default js/weapons/<id>.js); text: false when the class has no js/i18n/<lang>/<id>.js file.
const CLASS_MANIFEST = [
  { id: 'axe' },
  { id: 'shaman', code: 'js/entities/totems.js' },
  { id: 'bow' },
  { id: 'druid', code: null, text: false },
  { id: 'claws' },
  { id: 'guardian' },
  { id: 'fire' },
  { id: 'alchemy' },
  { id: 'hammer' },
  { id: 'spear' },
  { id: 'ice' },
  { id: 'necro' },
  { id: 'daggers' },
  { id: 'illusion' },
  { id: 'warlock' },
  { id: 'windblade' },
  { id: 'bard' },
  { id: 'priest' },
  { id: 'mud' },
];

// Paths of the scripts of one kind for every class: 'stats' (constants/class_stats/<id>.js), 'code', or 'text-en' / 'text-es'.
function classScriptPaths(kind) {
  const paths = [];
  for (const entry of CLASS_MANIFEST) {
    if (kind === 'stats') {
      paths.push('constants/class_stats/' + entry.id + '.js');
    } else if (kind === 'code') {
      const codePath = entry.code === undefined ? 'js/weapons/' + entry.id + '.js' : entry.code;
      if (codePath) {
        paths.push(codePath);
      }
    } else if (entry.text !== false) {
      paths.push('js/i18n/' + kind.slice(5) + '/' + entry.id + '.js');
    }
  }
  return paths;
}

// Writes the <script> tags of one kind in manifest order (called while the page is still loading, so order is kept).
function writeClassScripts(kind) {
  for (const path of classScriptPaths(kind)) {
    document.write('<script src="' + path + '"><\/script>');
  }
}

// Loads both languages: the shared texts first, then one file per class.
function writeTextScripts() {
  for (const language of ['en', 'es']) {
    document.write('<script src="js/i18n/' + language + '/common.js"><\/script>');
    writeClassScripts('text-' + language);
  }
}
