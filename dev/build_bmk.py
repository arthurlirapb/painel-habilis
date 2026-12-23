#!/usr/bin/env python3
"""Gera o BOOKMARKLET do index.html a partir de dev/atualizador.js (precisa de node/npx para o terser).
Uso: python3 dev/build_bmk.py   (rodar na raiz do repositório)"""
import re, subprocess, urllib.parse
h = open('index.html', encoding='utf-8').read()
anon = re.search(r"const SB_KEY = '([^']+)'", h)[1]
i = h.index('const BOOKMARKLET = "') + len('const BOOKMARKLET = "'); j = h.index('";\n', i)
tok = re.search(r"[0-9a-f]{48}", urllib.parse.unquote(h[i:j]))[0]
src = open('dev/atualizador.js', encoding='utf-8').read().replace('__ANON__', anon).replace('__TOKEN__', tok)
m = subprocess.run(['npx', '--yes', 'terser', '--compress', '--mangle', '--format', 'quote_style=1'], input=src, capture_output=True, text=True, check=True).stdout.strip()
b = 'javascript:' + urllib.parse.quote(m, safe="!*'()~-_.")
assert '"' not in b and '\\' not in b
open('/tmp/atualizador.min.js', 'w', encoding='utf-8').write(m)
open('index.html', 'w', encoding='utf-8').write(h[:i] + b + h[j:])
print('favorito:', len(b), 'caracteres')
