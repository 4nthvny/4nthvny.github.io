import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { readFileSync } from 'node:fs';
import { terminalOutput } from './src/lib/shiki-terminal.mjs';

// Shiki has no built-in EQL (Elastic Event Query Language) grammar; ours lives in src/grammars.
const eql = JSON.parse(readFileSync(new URL('./src/grammars/eql.tmLanguage.json', import.meta.url), 'utf8'));

export default defineConfig({
  site: 'https://4nthvny.com',
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [sitemap()],
  redirects: {
    // The Impacket post moved when Detection Engineering became a series; keep old shared links working.
    '/writeups/projects/detection-engineering/': '/writeups/projects/detection-engineering/impacket/',
  },
  markdown: {
    shikiConfig: { theme: 'github-dark-dimmed', wrap: true, langs: [eql], transformers: [terminalOutput()] },
  },
});
