import { getCollection, type CollectionEntry } from 'astro:content';

export type Entry = CollectionEntry<'entries'>;

export const SITE = {
  title: "Anthony Rivera",
  handle: '4nthvny',
  description:
    'Anthony Rivera: Information Security student at Cal Poly Pomona focused on detection engineering and threat hunting. Write-ups, projects and certification reviews.',
  email: 'anthony.d.rivera@outlook.com',
  github: 'https://github.com/4nthvny',
  linkedin: 'https://www.linkedin.com/in/anthony-d-rivera',
  defaultImage: '/assets/images/og-image-v2.png',
};

export const NAV = [
  { title: 'Home', href: '/' },
  { title: 'About', href: '/aboutme/' },
  { title: 'Write-ups', href: '/write-ups/' },
  { title: 'Certifications', href: '/certifications/' },
];

// title + blurb are the original page titles/intros from the old Jekyll site
export const CATEGORIES = {
  htb: { label: 'Hack The Box', title: 'HTB Writeups', short: 'HTB', href: '/writeups/htb/', blurb: 'Below are some of my HackTheBox writeups:' },
  bandit: { label: 'Bandit (OverTheWire)', title: 'Bandit Writeups', short: 'Bandit', href: '/writeups/bandit/', blurb: 'Below are some of my Bandit OverTheWire writeups:' },
  projects: { label: 'Projects', title: 'Project Writeups', short: 'Project', href: '/writeups/projects/', blurb: 'Below are some of my project writeups:' },
  certifications: { label: 'Certifications', title: 'Certifications', short: 'Cert', href: '/certifications/', blurb: 'Below are the certifications I have earned and my reviews on each.' },
  blog: { label: 'Blog', title: 'Posts', tab: 'Blog', short: 'Blog', href: '/blog/', blurb: 'My thoughts and ideas' },
} as const;

// original listing order from the old index pages (entries not listed fall back to date order)
const ORDER: Partial<Record<string, string[]>> = {
  htb: ['brutus', 'fluffy', 'active', 'chatterbox', 'codify', 'connected', 'devvortex', 'flight', 'irked', 'keeper', 'nibbles', 'pilgrimage', 'poison', 'popcorn', 'return', 'sea', 'servmon', 'solidstate', 'sunday', 'tabby'],
  bandit: ['level1', 'level2'],
};

export type CategoryKey = keyof typeof CATEGORIES;

export const categoryOf = (e: Entry) => e.id.split('/')[0] as CategoryKey;

export const slugOf = (e: Entry) => e.data.permalink.replace(/^\/+|\/+$/g, '');

export const urlOf = (e: Entry) => '/' + slugOf(e) + '/';

export function imageOf(e: Entry) {
  if (e.data.image) return e.data.image;
  if (categoryOf(e) === 'htb') return '/assets/images/hackcat-v2.png';
  return undefined;
}

export function readingTime(body = '') {
  const words = body
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#>*_`\-\[\]\(\)!]/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export function excerpt(body = '', len = 180) {
  const text = body
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^#+\s.*$/gm, ' ')
    .replace(/[*_`>#]|^-{3,}$/gm, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > len ? text.slice(0, len).replace(/\s+\S*$/, '') + '…' : text;
}

export const fmtDate = (d: Date) =>
  d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: '2-digit', timeZone: 'UTC' });

export const isoDate = (d: Date) => d.toISOString().slice(0, 10);

export async function allEntries() {
  const list = await getCollection('entries');
  return list.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf() || a.data.title.localeCompare(b.data.title));
}

export async function entriesIn(cat: CategoryKey) {
  const list = (await allEntries()).filter((e) => categoryOf(e) === cat);
  const order = ORDER[cat];
  if (!order) return list;
  const rank = (e: Entry) => {
    const i = order.indexOf(e.id.split('/').at(-1)!);
    return i === -1 ? order.length : i;
  };
  return [...list].sort((a, b) => rank(a) - rank(b));
}
