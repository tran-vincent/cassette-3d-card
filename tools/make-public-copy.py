#!/usr/bin/env python3
"""Makes the public GitHub copy of cassette-3d-card.js from the Home Assistant (M3) copy.

Usage: python3 make-public-copy.py <live cassette-3d-card.js> <output file>

The live copy keeps finishes and pictures that use other companies' names and logos (the Tower Records
and Death Stranding 2 CD finishes, the Compact Disc Recordable logo). This script takes them out so the
public repo has none of them. It stops with an error if anything is left, or if an expected piece is missing
(so a change in the live file is noticed instead of copied half-done).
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

left = re.findall(r'.*(?:tower|death_stranding|stranding|recordable\.webp|cd-recordable).*', s, re.I)
if left:
    sys.exit('still in the file:\n' + '\n'.join(left))
open(dst, 'w', encoding='utf-8').write(s)
print('ok', dst)
