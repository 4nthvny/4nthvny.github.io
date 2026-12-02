import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const entries = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/entries' }),
  schema: z.object({
    title: z.string().transform((s) => s.trim()),
    date: z.coerce.date(),
    permalink: z.string(),
    image: z.string().optional(),
    subtitle: z.string().optional(),
    toc_headings: z.string().optional(),
  }),
});

const pages = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/pages' }),
  schema: z.object({ title: z.string().optional() }),
});

export const collections = { entries, pages };
