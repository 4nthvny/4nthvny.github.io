# 4nthvny.com

Personal site and security write-ups. Built with [Astro](https://astro.build), deployed to GitHub Pages via Actions.

```sh
npm install
npm run dev      # http://localhost:4321
npm run build    # outputs to dist/
```

- Write-ups / cert reviews / posts: `src/content/entries/<category>/*.md` (front matter: `title`, `date`, `permalink`, optional `image`, `subtitle`, `toc_headings`)
- About page: `src/content/pages/about.md`
- Terminal CTF: `src/scripts/terminal.ts`
- Images, PDFs, CNAME: `public/`
