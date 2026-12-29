# Segurança, passo 3 (29/12/2026)

O que muda: o Painel deixa de baixar a base inteira cifrada. O banco confere o login e devolve só os dados da unidade e dos apps da pessoa. Os agendamentos passam a exigir login. Os botões "Atualizar" usam um código de 60 minutos, para um sistema e um uso.

## Publicar
1. Rodar `01_abrir.sql` no banco. Não muda nada do que está no ar.
2. Unir a branch `seguranca-passo-3` à `main`. O GitHub Pages publica em cerca de 1 minuto.
3. Conferir com um usuário de cada unidade: Notas, Busca Ativa, Raio-X e Boletim Consolidado.
4. Rodar `02_fechar.sql`. A partir daqui, a base não sai mais sem login.
5. Quem atualiza os dados apaga os favoritos antigos e arrasta os novos.

## Voltar atrás
Rodar `02_fechar_desfazer.sql` e reverter o merge na `main`. As funções do `01_abrir.sql` podem ficar.

## Testar
`npm i --no-save @electric-sql/pglite && node dev/seguranca/testes/banco.mjs` (41 verificações, dados fictícios).

## Regras para quem mexer depois
- Bloco novo em `habilis_painel_dados` precisa de regra de unidade em `painel_bloco`; sem regra, o banco recusa para quem é de uma unidade só.
- Texto vindo de fora entra na tela com `esc()`. Dica (`data-tip`) só aceita negrito, itálico e quebra de linha.
- Depois de editar `dev/atualizador.js`, `dev/lize_bmk.js` ou `dev/medalhei_bmk.js`, rodar `python3 dev/build_bmk.py`.
