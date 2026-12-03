# Desk Print Cartuchos

![GitHub repo size](https://img.shields.io/github/repo-size/NathanCarvalhodaCunha/deskprint-cartuchos?style=for-the-badge)
![GitHub language count](https://img.shields.io/github/languages/count/NathanCarvalhodaCunha/deskprint-cartuchos?style=for-the-badge)
![GitHub forks](https://img.shields.io/github/forks/NathanCarvalhodaCunha/deskprint-cartuchos?style=for-the-badge)
![GitHub open issues](https://img.shields.io/github/issues/NathanCarvalhodaCunha/deskprint-cartuchos?style=for-the-badge)
![GitHub open pull requests](https://img.shields.io/github/issues-pr/NathanCarvalhodaCunha/deskprint-cartuchos?style=for-the-badge)

<img src=".github/preview.png" alt="Desk Print Cartuchos preview">

> Landing page for **Desk Print Cartuchos**, a printer supplies store in downtown Atibaia (São Paulo, Brazil) that sells printers, cartridges, toners and inks, and offers refills, screen printing supplies and printer repair. It opens with a 3D printer, modeled entirely in code, that wakes up and prints a page, and every contact button leads to the store's WhatsApp.

🔗 **Live demo:** [deskprintcartuchos.vercel.app](https://deskprintcartuchos.vercel.app)

## ✅ Features

- [x] Opening animation with a 3D multifunction printer built from procedural geometry in Three.js: the panel lights up, the paper feeds in short steps like a real inkjet and the printed page comes out
- [x] Scrolling, clicking or pressing a key speeds up the rest of the opening, so nobody has to wait
- [x] The printer follows the mouse and the page scroll, lit by a virtual photo studio of light boxes instead of an HDR file
- [x] Interactive 3D showcase for the 7 products and services (cartridges, toners, inks, printers, screen printing, refills and repair), with drag to rotate and a clean wipe between models
- [x] 3D labels, screens and prints carry the store's dP monogram, drawn on canvas textures
- [x] Headings "printed" line by line as they scroll into view, and words that light up as you read
- [x] Halftone dot field in the final call to action that ripples and grows near the cursor
- [x] Real 5-star Google reviews, embedded map, directions link and a button that copies the address
- [x] WhatsApp and phone buttons throughout, a floating WhatsApp button on desktop and an action bar on phones
- [x] Lighter 3D on phones and slower devices: no post-processing, shadows or clearcoat, lower resolution and adaptive quality
- [x] Respects "reduce motion" and shows a static illustration when WebGL is not available
- [x] Link preview image, schema.org store data and favicons with the dP monogram
- [x] Responsive layout for desktop, tablet and phone, with a slide-in mobile menu

## 🛠 Technologies

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white) ![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white) ![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black) ![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white) ![Three.js](https://img.shields.io/badge/Three.js-000000?style=for-the-badge&logo=threedotjs&logoColor=white) ![GSAP](https://img.shields.io/badge/GSAP-0AE448?style=for-the-badge&logo=greensock&logoColor=black) ![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

Also: WebGL post-processing with UnrealBloom, Canvas 2D textures, IntersectionObserver and the Manrope font from Fontsource.

## 💻 Prerequisites

Before you begin, make sure you have:

- [Node.js](https://nodejs.org/) 20.19 or newer
- [Git](https://git-scm.com/) installed

## 🚀 Installing Desk Print Cartuchos

To install Desk Print Cartuchos, follow these steps:

Linux and macOS:

```bash
git clone https://github.com/NathanCarvalhodaCunha/deskprint-cartuchos.git
cd deskprint-cartuchos
npm install
```

Windows:

```powershell
git clone https://github.com/NathanCarvalhodaCunha/deskprint-cartuchos.git
cd deskprint-cartuchos
npm install
```

## ☕ Using Desk Print Cartuchos

Start the development server and open http://127.0.0.1:5173:

```bash
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | development server with hot reload |
| `npm run build` | builds the site to `dist/` |
| `npm run preview` | serves the production build at http://127.0.0.1:4173 |

The store's texts, products, reviews and contact details live in `index.html`, colors, fonts and layout in `src/styles/main.css`, and the 3D scenes in `src/three/`. In development, add `?motion=full` to the address to play the full opening even with "reduce motion" turned on, or `?quality=low` / `?quality=high` to force the 3D quality level.

## 📁 Project structure

```
├── index.html          # page content: texts, products, reviews and contact
├── public/             # logo, dP monogram, favicons and link preview image
├── src/
│   ├── main.js         # opening animation, 3D quality level and page setup
│   ├── styles/main.css # colors, fonts and responsive layout
│   ├── three/          # hero printer, product showcase, 3D models and canvas textures
│   └── ui/             # header and menus, products list, printed headings, highlights, halftone and contact
└── vite.config.js
```

## 📫 Contributing to Desk Print Cartuchos

To contribute to Desk Print Cartuchos, follow these steps:

1. Fork this repository.
2. Create a branch: `git checkout -b <branch_name>`.
3. Make your changes and commit them: `git commit -m '<commit_message>'`
4. Push to the original branch: `git push origin <branch_name>`
5. Create the pull request.

Alternatively, see the GitHub documentation on [creating a pull request](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request).

## 🤝 Contributors

<table>
  <tr>
    <td align="center">
      <a href="https://github.com/NathanCarvalhodaCunha" title="Nathan Carvalho da Cunha on GitHub">
        <img src="https://github.com/NathanCarvalhodaCunha.png" width="100" alt="Nathan Carvalho da Cunha's GitHub photo"/><br>
        <sub>
          <b>Nathan Carvalho da Cunha</b>
        </sub>
      </a>
    </td>
  </tr>
</table>
