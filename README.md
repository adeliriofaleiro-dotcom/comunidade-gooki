# Comunidade e Bem-Estar Gooki

PWA estático do beta fechado, para uso interno e convidados. Não há etapa de build: publique a raiz deste repositório em `app.gooki.com.br` (HTTPS).

O app guarda presenças, receitas favoritas, mural, check-in e métricas só no aparelho, em `localStorage`.

## Testes

```bash
node tests/verify.js
```

## Pré-visualizar

```bash
python3 -m http.server 4173
```

Abra o endereço local no celular, na mesma rede, ou no navegador do computador. A instalação e o modo offline pedem HTTPS no domínio final, ou `localhost` neste teste.

## Ícones

Os PNG já estão em `icons/`: `apple-touch-icon.png` (180×180, fundo opaco), `icon-192.png`, `icon-512.png` e `icon-512-maskable.png`. O atalho no iPhone aparece como Gooki Clube. Para gerar de novo:

```bash
node scripts/generate-icons.js
```

## Publicar em app.gooki.com.br

Sirva esta pasta como raiz do site. O arquivo `_headers` vale para Cloudflare Pages e Netlify (cabeçalho do manifesto, `sw.js` sem cache longo, e `noindex`).

No Android, use **Instalar no celular**. No iPhone, abra no Safari, toque em Compartilhar e escolha Adicionar à Tela de Início.
