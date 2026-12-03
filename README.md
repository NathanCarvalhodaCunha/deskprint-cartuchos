# Desk Print Cartuchos — landing page

**No ar:** https://deskprintcartuchos.vercel.app

Site da Desk Print Cartuchos (Rua José Alvim, 456 — Centro, Atibaia/SP): impressoras, cartuchos, toners,
tintas, serigrafia, recarga e assistência técnica.

Feito com [Vite](https://vite.dev), [Three.js](https://threejs.org) (impressora 3D e vitrine de produtos,
modelados em código) e [GSAP](https://gsap.com) (abertura e animações).

## Rodar no computador

```bash
npm install
npm run dev      # http://127.0.0.1:5173
```

Em desenvolvimento, `?motion=full` no endereço força a abertura completa mesmo com "reduzir movimento"
ligado no sistema.

## Gerar a versão final

```bash
npm run build    # gera a pasta dist/
npm run preview  # confere a versão final em http://127.0.0.1:4173
```

Na Vercel o projeto é detectado como Vite: comando `npm run build`, pasta de saída `dist`.

## Onde mexer

- `index.html` — textos, produtos, avaliações e contato
- `src/styles/main.css` — cores, fontes e layout (computador, tablet e celular)
- `src/three/` — cena 3D da abertura (`heroScene.js`), impressora (`printer.js`) e vitrine (`productScene.js`, `productModels.js`)
- `public/logo-deskprint.svg` — logo (redesenhado em vetor a partir da fachada da loja; troque pelo arquivo original, se tiver)
- `public/favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` — ícones da aba e do celular
