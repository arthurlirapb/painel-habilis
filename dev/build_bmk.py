#!/usr/bin/env python3
"""Gera os favoritos (index.html, avaliacoes.js, olimpico.js, inadimplencia.js) a partir de dev/*.js. Usa npx terser.
Uso, na raiz do repositório: python3 dev/build_bmk.py
Os favoritos não levam segredo: quem atualiza cola o código temporário gerado no Painel."""
import re, subprocess, urllib.parse
anon = re.search(r"const SB_KEY = '([^']+)'", open('index.html', encoding='utf-8').read())[1]
for fonte, alvo, const in (('dev/atualizador.js', 'index.html', 'BOOKMARKLET'), ('dev/lize_bmk.js', 'avaliacoes.js', 'AV_LIZE_BMK'), ('dev/medalhei_bmk.js', 'olimpico.js', 'OL_BMK'), ('dev/inadimplencia_bmk.js', 'inadimplencia.js', 'IN_BMK')):
    src = open(fonte, encoding='utf-8').read().replace('__ANON__', anon)
    assert '__TOKEN__' not in src
    m = subprocess.run(['npx', '--yes', 'terser', '--compress', '--mangle', '--format', 'quote_style=1'], input=src, capture_output=True, text=True, check=True).stdout.strip()
    b = 'javascript:' + urllib.parse.quote(m, safe="!*'()~-_.")
    assert '"' not in b and '\\' not in b
    h = open(alvo, encoding='utf-8').read(); ini = f'const {const} = "'
    i = h.index(ini) + len(ini); j = h.index('";', i)
    open(alvo, 'w', encoding='utf-8').write(h[:i] + b + h[j:])
    print(alvo, len(b), 'caracteres')
