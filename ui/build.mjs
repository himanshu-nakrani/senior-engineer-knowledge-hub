// Bundles ui/src into site/ui.js. The bundle is committed, so the site itself needs no Node to build.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import * as esbuild from 'esbuild';

/** The licence texts of every package that ended up in the bundle. */
function writeLicences(inputs) {
  const folders = new Set(inputs.map((f) => /.*node_modules\/(@[^/]+\/)?[^/]+/.exec(f)?.[0]).filter(Boolean));
  const texts = [...folders].sort().map((folder) => {
    const { name, version, license } = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'));
    const file = ['LICENSE', 'LICENSE.md', 'license', 'LICENSE.txt']
      .map((f) => join(folder, f))
      .find(existsSync);
    return `${name} ${version} (${license})\n\n${file ? readFileSync(file, 'utf8').trim() : ''}`;
  });
  const out = join(dirname(options.outfile), 'licenses.txt');
  writeFileSync(out, `ui.js contains these packages.\n\n${texts.join(`\n\n${'-'.repeat(72)}\n\n`)}\n`);
  console.log(`${texts.length} licences in ${out}`);
}

const options = {
  entryPoints: [new URL('src/main.jsx', import.meta.url).pathname],
  outfile: new URL('../site/ui.js', import.meta.url).pathname,
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['chrome120', 'firefox121', 'safari17'],
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  legalComments: 'none', // every licence is in licenses.txt
  metafile: true,
  nodePaths: (process.env.NODE_PATH ?? '').split(':').filter(Boolean),
  logLevel: 'info',
};

if (process.argv.includes('--watch')) {
  const context = await esbuild.context(options);
  await context.watch();
} else {
  const { metafile } = await esbuild.build(options);
  writeLicences(Object.keys(metafile.inputs));
}
