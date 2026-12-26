// Tiny static-site build: src/pages/*.html + src/layout.html -> dist/
// No dependencies. Node 20+.
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';

const root = new URL('.', import.meta.url);
const dist = new URL('dist/', root);

// Public origin of the site. Set SITE_URL in your host's build settings; the
// fallbacks only keep the build working without any configuration.
const siteUrl = (
  process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) ||
  'https://demo-regression.example'
).replace(/\/$/, '');

const commit =
  process.env.VERCEL_GIT_COMMIT_SHA || process.env.CF_PAGES_COMMIT_SHA || process.env.GITHUB_SHA || 'local';

// Only builds that say they are staging are hidden from search engines.
const robots = process.env.SITE_ENV === 'staging' ? 'noindex,nofollow' : 'index,follow';

const layout = await readFile(new URL('src/layout.html', root), 'utf8');

function fill(template, values) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in values)) throw new Error(`Unknown placeholder {{${key}}}`);
    return values[key];
  });
}

// A page file is "key: value" lines, a line with ---, then the HTML of <main>.
function parsePage(source) {
  const [head, ...rest] = source.split(/^---\s*$/m);
  const meta = Object.fromEntries(
    head
      .trim()
      .split('\n')
      .map((line) => line.split(/:\s(.*)/s).slice(0, 2)),
  );
  return { meta, body: rest.join('---').trim() };
}

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(new URL('src/static/', root), dist, { recursive: true });

const files = (await readdir(new URL('src/pages/', root))).filter((f) => f.endsWith('.html')).sort();
const pages = [];
for (const file of files) {
  const { meta, body } = parsePage(await readFile(new URL(`src/pages/${file}`, root), 'utf8'));
  const slug = file.replace(/\.html$/, '');
  const path = slug === 'index' ? '/' : `/${slug}`;
  pages.push({ ...meta, slug, path, body });
}

const nav = pages.map((p) => `<a href="${p.path}">${p.nav}</a>`).join('\n      ');

for (const page of pages) {
  const html = fill(layout, {
    title: page.title,
    description: page.description,
    robots,
    canonical: siteUrl + page.path,
    nav,
    content: page.body,
  });
  const out = page.slug === 'index' ? 'index.html' : `${page.slug}/index.html`;
  await mkdir(new URL(out, dist).pathname.replace(/[^/]+$/, ''), { recursive: true });
  await writeFile(new URL(out, dist), html);
}

const urls = pages.map((p) => `  <url><loc>${siteUrl}${p.path}</loc></url>`).join('\n');
await writeFile(
  new URL('sitemap.xml', dist),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
);
await writeFile(new URL('robots.txt', dist), `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`);
await writeFile(new URL('build.txt', dist), `${commit}\n`);

console.log(`Built ${pages.length} pages for ${siteUrl} (commit ${commit.slice(0, 12)})`);
