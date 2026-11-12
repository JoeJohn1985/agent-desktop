// Bündelt preload.js samt marked, highlight.js und DOMPurify zu preload.bundle.js.
// Ein Sandbox-Preload darf nur electron und wenige Builtins per require laden,
// daher muss alles andere eingebettet werden. Das Ergebnis ist eingecheckt;
// `node scripts/build-preload.js` erzeugt es neu, `--check` prüft nur auf Aktualität.
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const root = path.join(__dirname, '..');
const output = path.join(root, 'preload.bundle.js');
const banner = '// GENERIERT aus preload.js — nicht von Hand ändern. Neu erzeugen: npm run build:preload';

function build() {
  const result = esbuild.buildSync({
    entryPoints: [path.join(root, 'preload.js')],
    bundle: true,
    write: false,
    platform: 'browser',
    format: 'iife',
    target: 'chrome130',
    external: ['electron'],
    banner: { js: banner },
    legalComments: 'none',
    logLevel: 'warning',
    absWorkingDir: root,
  });
  return result.outputFiles[0].text.replace(/\r\n/g, '\n');
}

if (require.main === module) {
  const text = build();
  if (process.argv.includes('--check')) {
    const current = fs.existsSync(output) ? fs.readFileSync(output, 'utf8').replace(/\r\n/g, '\n') : '';
    if (current !== text) {
      console.error('preload.bundle.js ist veraltet. Bitte `npm run build:preload` ausführen.');
      process.exit(1);
    }
  } else {
    fs.writeFileSync(output, text);
    console.log(`preload.bundle.js geschrieben (${text.length} Zeichen)`);
  }
}

module.exports = { build, output };
