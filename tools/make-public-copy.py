#!/usr/bin/env python3
"""Makes the public GitHub copy of the card's readable source from the Home Assistant (M3) copy.

Usage: python3 tools/make-public-copy.py <live cassette-3d-card.src.js> src/cassette-3d-card.js
       then: npm run build   (writes the minified dist/ files from src/)

The live copy keeps finishes and pictures that use other companies' names and logos (the Tower Records
and Death Stranding 2 CD finishes, the Compact Disc Recordable logo). This script takes them out so the
public repo has none of them. It stops with an error if anything is left, or if an expected piece is missing
(so a change in the live file is noticed instead of copied half-done).
It also rewrites the notes that only fit the Home Assistant copy (its file list, the
BUILD section and its rollback backups) so they describe the repo's src/ and dist/.
"""
import re, sys

src, dst = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()

# Replaces exactly `count` matches of a regex (fails loudly when the live file changed shape).
def sub(pattern, repl, count=1, flags=re.M):
    global s
    n = len(re.findall(pattern, s, flags))
    if n != count:
        sys.exit(f'expected {count} match(es), found {n}: {pattern}')
    s = re.sub(pattern, repl, s, flags=flags)

# Removes every CSS rule (one line or several) whose selector starts with one of the given prefixes.
def drop_rules(prefix_re):
    global s
    out, lines, i, dropped = [], s.split('\n'), 0, 0
    while i < len(lines):
        if re.match(prefix_re, lines[i]):
            depth = 0
            while True:
                depth += lines[i].count('{') - lines[i].count('}')
                i += 1
                if depth <= 0 and '}' in lines[i - 1]:
                    break
            dropped += 1
            continue
        out.append(lines[i]); i += 1
    s = '\n'.join(out)
    return dropped

BRANDS = r'(?:tower_records|death_stranding_2)'
# header notes
sub(r'^ \*     cd-recordable\.webp .*\n', '')
sub(r'^ \*     cd-tower-wordmark\.webp .*\n \*     cd-tower-seal\.webp .*\n \*                             public GitHub repo\)\.\n', '')
sub(r'neon_yellow, tower_records,\n \*     death_stranding_2, neo_blue\.', 'neon_yellow, neo_blue.')
sub(r'neon_yellow, tower_records, death_stranding_2, neo_blue', 'neon_yellow, neo_blue')
# code
sub(r"'neon_yellow', 'tower_records', 'death_stranding_2', 'neo_blue'", "'neon_yellow', 'neo_blue'")
sub(r", opt\('tower_records', 'Tower Records'\), opt\('death_stranding_2', 'Death Stranding 2'\)", '')
sub(r'Neon Yellow, Tower Records, Death Stranding 2 or Neon Blue', 'Neon Yellow or Neon Blue')
# CSS: the brand finishes' own rules, their pictures' rules, and the @media block that only moved the seal
sub(r'^@media \(prefers-reduced-motion: no-preference\) \{\n  \.cd-player\[data-finish="tower_records"\]\.playing:not\(\.cover-on\) \.cd-tower-insert \{\n[^\n]*\n  \}\n\}\n', '')
if drop_rules(r'^\.cd-player\[data-finish="' + BRANDS + r'"\]') < 10: sys.exit('fewer brand rules than expected')
drop_rules(r'^\.cd-tower-(?:insert|brand)\b')
drop_rules(r'^\.cd-recordable \{')
sub(r', \[data-finish="' + BRANDS + r'"\]', '', count=12)
sub(r':is\(\[data-finish="tower_records"\], (:has\(\.cd-art:not\(\[hidden\]\)\))\)', r'\1')
# markup
sub(r'^ *<img class="cd-recordable"[^\n]*\n', '')
sub(r'^ *<div class="cd-tower-insert"[^\n]*\n', '')
sub(r'^ *<img class="cd-tower-brand"[^\n]*\n', '')

# Replaces one exact piece of text (fails loudly when the live notes changed).
def lit(old, new):
    global s
    n = s.count(old)
    if n != 1:
        sys.exit(f'expected 1 match, found {n}: {old[:70]!r}')
    s = s.replace(old, new)

# notes: the file list and BUILD section describe the repo instead of the live folder
lit(""" *   Files in /config/www/cassette-3d-card/:
 *     cassette-3d-card.src.js THIS FILE: the readable source. Edit this one, then
 *                             rebuild (see BUILD below). Not registered as a resource.
 *     cassette-3d-card.js     the card as browsers load it: built from this file,
 *                             minified (never edit it by hand). Resource:
 *                             /local/cassette-3d-card/cassette-3d-card.js?v=...
 *     *.js.gz, *.js.br        compressed copies of the two built .js files. Home
 *                             Assistant's web server sends these instead of the .js
 *                             to browsers that accept them, so they are rebuilt with it.
 *     tools/build.mjs         the build script (esbuild; see BUILD).
""", """ *   THIS FILE is the readable source: src/cassette-3d-card.js in the GitHub repo.
 *   It is not installed; the build (see BUILD below) makes the files in dist/.
 *   Files in /config/www/cassette-3d-card/ (everything in the repo's dist/):
 *     cassette-3d-card.js     the card as browsers load it: built from this file,
 *                             minified (never edit it by hand). Resource:
 *                             /local/cassette-3d-card/cassette-3d-card.js?v=...
 *     *.js.gz                 gzip copies of the two built .js files. Home
 *                             Assistant's web server sends these instead of the .js
 *                             to browsers that accept gzip, so they are rebuilt with it.
""")
lit(""" *   node tools/build.mjs cassette-3d-card.src.js .   (from this folder; needs Node
 *   and `npm install esbuild three@0.149.0` next to tools/build.mjs, or run it from
 *   the cassette-3d-card repo clone). It writes cassette-3d-card.js, three.module.min.js
 *   and their .gz / .br copies. Then raise the resource's ?v= so browsers fetch it.
""", """ *   In the repo: npm install (once), then npm run build
 *   (= node tools/build.mjs src/cassette-3d-card.js dist --no-br). It writes
 *   dist/cassette-3d-card.js, dist/three.module.min.js and their .gz copies.
 *   Commit dist/ with src/. After installing a new build, raise the resource's ?v=.
""")
lit(""" *   Rollback copies from the first build: cassette-3d-card.pre-minify-2212.js.bak
 *   and three.module.min.pre-minify-2212.js.bak (the full three.js).
""", "")
lit(""" *     A stale .br / .gz copy is served in place of a newer .js.
""", """ *     A stale .gz copy is served in place of a newer .js.
""")

left = re.findall(r'.*(?:tower|death_stranding|stranding|recordable\.webp|cd-recordable|\.bak\b|\.src\.js).*', s, re.I)
if left:
    sys.exit('still in the file:\n' + '\n'.join(left))
open(dst, 'w', encoding='utf-8').write(s)
print('ok', dst)
