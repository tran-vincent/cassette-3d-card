#!/usr/bin/env node
/**
 * ============================================================================
 * DEVELOPER NOTES — tools/build.mjs (Cassette 3D Card build)
 * ============================================================================
 * WHAT IT DOES
 *   Turns the readable, commented card source into the small files a browser
 *   downloads. The source stays the file you edit and review; the output is
 *   only ever generated, never edited by hand.
 *
 * USAGE
 *   npm install                      (once: esbuild + three@0.149.0)
 *   node tools/build.mjs <source.js> <out dir> [--no-three] [--no-compress] [--no-br]
 *     public repo:  npm run build
 *                   (= node tools/build.mjs src/cassette-3d-card.js dist --no-br)
 *     Home Assistant copy:
 *       node tools/build.mjs /config/www/cassette-3d-card/cassette-3d-card.src.js \
 *                            /config/www/cassette-3d-card
 *
 * WHAT IT WRITES (in <out dir>)
 *   cassette-3d-card.js        the card, minified (CSS and HTML templates too)
 *   three.module.min.js        three.js r149 with only the classes the card uses
 *   *.js.gz, *.js.br           pre-compressed copies. Home Assistant's web
 *                              server sends the .gz instead of the .js to
 *                              browsers that accept gzip (seen on HA in Dec 2026;
 *                              it did not send the .br), so they must always be
 *                              rebuilt with the .js (a stale .gz would be served
 *                              in place of a newer .js). --no-br skips the .br.
 *
 * HOW EACH STEP WORKS (code map)
 *   minifyCssTemplate()  CARD_CSS: ${...} pieces swapped for placeholders,
 *                        minified with esbuild's CSS minifier, swapped back.
 *   squeezeHtml()        *_HTML templates: each run of whitespace that holds a
 *                        line break becomes one space (same rendering in HTML).
 *   minifyJs()           esbuild minify as an ES module (top-level names may be
 *                        renamed; strings, element names and window.* globals
 *                        are never renamed).
 *   buildThree()         every THREE.X in the card's code (comments are ignored;
 *                        THREE[...] in code stops the build) is exported from three,
 *                        bundled and tree-shaken; anything else is left out.
 *   emit()               writes each output plus its gzip -9 and (unless
 *                        --no-br) brotli q11 copies.
 *   checks               the build stops if a template is missing, a
 *                        placeholder does not come back, or the trimmed three
 *                        lacks a name the card uses.
 *
 * DEBUGGING TIPS
 *   - Card broken only in the built file: build with --no-compress, open the
 *     output, and compare behaviour against loading the source file directly
 *     (point the resource at cassette-3d-card.src.js for a test).
 *   - "X is not a constructor" from three: the card used THREE.X in a way this
 *     script did not see (e.g. THREE[name]); add X to EXTRA_THREE below.
 *   - Old code still showing: raise the resource's ?v= number; browsers cache
 *     the file, and a stale .gz is served in place of a newer .js.
 * ============================================================================
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync, brotliCompressSync, constants as Z } from 'node:zlib';
import * as esbuild from 'esbuild';

const HERE = dirname(fileURLToPath(import.meta.url));
const EXTRA_THREE = []; // three names the card reaches in a way the scan below cannot see
const args = process.argv.slice(2);
const [srcPath, outDir] = args.filter((a) => !a.startsWith('--'));
const withThree = !args.includes('--no-three');
const withCompress = !args.includes('--no-compress');
const withBr = !args.includes('--no-br');
if (!srcPath || !outDir) { console.error('usage: node tools/build.mjs <source.js> <out dir> [--no-three] [--no-compress] [--no-br]'); process.exit(1); }

// Stops the build with a message (used by every check).
function fail(msg) { console.error('build failed: ' + msg); process.exit(1); }

// Finds `const NAME = \`...\`;` in the source and returns its start/end and body.
function findTemplate(s, name) {
  const head = `const ${name} = \``;
  const i = s.indexOf(head);
  if (i < 0) fail(`template ${name} not found`);
  const start = i + head.length;
  let j = start, depth = 0;
  for (; j < s.length; j++) {          // walk to the closing backtick, skipping ${ ... } pieces
    if (s[j] === '\\') { j++; continue; }
    if (depth === 0 && s[j] === '`') break;
    if (s[j] === '$' && s[j + 1] === '{') { depth++; j++; continue; }
    if (depth > 0 && s[j] === '}') depth--;
  }
  return { start, end: j, body: s.slice(start, j) };
}

// Splits a template body into literal text and ${...} pieces (one level deep).
function splitInterp(body) {
  const parts = []; let i = 0, last = 0;
  while ((i = body.indexOf('${', i)) >= 0) {
    let d = 1, j = i + 2;
    for (; j < body.length && d; j++) { if (body[j] === '{') d++; else if (body[j] === '}') d--; }
    parts.push({ text: body.slice(last, i) }, { expr: body.slice(i, j) });
    last = i = j;
  }
  parts.push({ text: body.slice(last) });
  return parts;
}

// Minifies the CSS template, keeping its ${...} pieces exactly as written.
async function minifyCssTemplate(body) {
  const parts = splitInterp(body);
  const exprs = parts.filter((p) => p.expr).map((p) => p.expr);
  const css = parts.map((p) => (p.text ?? `9${exprs.indexOf(p.expr)}87654321`)).join('');
  const { code } = await esbuild.transform(css, { loader: 'css', minify: true, charset: 'utf8', logLevel: 'error' });
  // Escape for a JS template literal before the ${...} pieces go back in.
  let out = code.trim().replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
  exprs.forEach((e, k) => {
    const ph = `9${k}87654321`;
    if (out.split(ph).length !== 2) fail(`CSS placeholder ${ph} did not survive minification once`);
    out = out.replace(ph, e);
  });
  return out;
}

// Collapses whitespace runs that contain a line break to one space (HTML renders them the same).
function squeezeHtml(body) {
  if (/<(pre|textarea)\b/i.test(body)) return body; // whitespace matters there
  return body.replace(/[ \t]*\n\s*/g, ' ').trim();
}

// Minifies the whole card as an ES module.
async function minifyJs(code) {
  const r = await esbuild.transform(code, {
    loader: 'js', format: 'esm', minify: true, target: 'esnext',
    legalComments: 'none', charset: 'utf8', logLevel: 'error',
  });
  return r.code;
}

// Builds three.js r149 with only the THREE.X names the card uses.
async function buildThree(src) {
  const codeOnly = (await esbuild.transform(src, { loader: 'js', format: 'esm', legalComments: 'none', logLevel: 'error' })).code; // comments removed
  const names = [...new Set([...codeOnly.matchAll(/\bTHREE\.([A-Za-z_$][\w$]*)/g)].map((m) => m[1]).concat(EXTRA_THREE))].sort();
  if (/\bTHREE\s*\[/.test(codeOnly)) fail('the card reads THREE[...] dynamically; list those names in EXTRA_THREE');
  const r = await esbuild.build({
    stdin: { contents: `export { ${names.join(', ')} } from 'three';`, resolveDir: HERE, loader: 'js' },
    bundle: true, format: 'esm', minify: true, write: false, legalComments: 'inline',
    target: 'esnext', logLevel: 'error',
  });
  const code = r.outputFiles[0].text;
  const exported = new Set([...code.matchAll(/export\s*\{([^}]*)\}/g)].flatMap((m) => m[1].split(',').map((x) => x.trim().split(/\s+as\s+/).pop())));
  const missing = names.filter((n) => !exported.has(n));
  if (missing.length) fail('trimmed three is missing: ' + missing.join(', '));
  return { code, names };
}

// Writes a file and, unless --no-compress, its .gz (and, unless --no-br, .br) copies; returns the sizes.
function emit(name, code) {
  const buf = Buffer.from(code, 'utf8');
  writeFileSync(join(outDir, name), buf);
  const size = { raw: buf.length };
  if (withCompress) {
    const gz = gzipSync(buf, { level: 9 });
    writeFileSync(join(outDir, name + '.gz'), gz);
    size.gz = gz.length;
    if (withBr) {
      const br = brotliCompressSync(buf, { params: { [Z.BROTLI_PARAM_QUALITY]: 11, [Z.BROTLI_PARAM_SIZE_HINT]: buf.length } });
      writeFileSync(join(outDir, name + '.br'), br);
      size.br = br.length;
    }
  }
  return size;
}

// Runs the whole build and prints a size report.
async function main() {
  const src = readFileSync(srcPath, 'utf8');
  mkdirSync(outDir, { recursive: true });
  let s = src;
  // Replace templates from the end of the file backwards so earlier offsets stay valid.
  const jobs = [['CARD_CSS', 'css'], ['DECK_HTML', 'html'], ['TN_HTML', 'html'], ['CD_HTML', 'html'], ['CARD_HTML', 'html']]
    .map(([n, kind]) => ({ n, kind, ...findTemplate(s, n) })).sort((a, b) => b.start - a.start);
  for (const t of jobs) {
    const body = t.kind === 'css' ? await minifyCssTemplate(t.body) : squeezeHtml(t.body);
    s = s.slice(0, t.start) + body + s.slice(t.end);
  }
  const version = (src.match(/DEVELOPER NOTES — cassette-3d-card\.js \(([^)]*)\)/) || [])[1] || '';
  const banner = `/*! Cassette 3D Card ${version} | MIT | built file: edit the readable source (see DEVELOPER NOTES there) and run tools/build.mjs | https://github.com/tran-vincent/cassette-3d-card */\n`;
  // Build everything first, then write, so a failed build leaves the old files untouched.
  const cardCode = banner + await minifyJs(s);
  const three = withThree ? await buildThree(src) : null;
  const report = [['source', { raw: Buffer.byteLength(src) }], ['cassette-3d-card.js', emit('cassette-3d-card.js', cardCode)]];
  if (three) report.push([`three.module.min.js (${three.names.length} names)`, emit('three.module.min.js', three.code)]);
  for (const [n, z] of report) console.log(n.padEnd(36), Object.entries(z).map(([k, v]) => `${k} ${(v / 1024).toFixed(1)} KB`).join('  '));
}

main().catch((e) => fail(e.stack || String(e)));
