// Builds the Manteo blog from blog-src/{fr,en}/*.html into static pages.
// Run: node scripts/build-blog.mjs
// Each source file starts with a JSON front matter block between "---json" and "---", then the article body in HTML.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://manteo.io';
const SIGNUP = 'https://app.manteo.io/#/signup';
const WA = 'https://wa.me/212730516606';

const L = {
  fr: {
    htmlLang: 'fr-MA', ogLocale: 'fr_MA', base: 'blog/', home: '', homeLabel: 'Accueil',
    blogName: 'Blog Manteo', blogTitle: 'Blog Manteo · WhatsApp Business pour les entreprises au Maroc',
    blogDesc: "Guides pratiques pour envoyer des campagnes WhatsApp, automatiser vos rappels et répondre à vos clients au Maroc, avec l'API officielle de Meta.",
    blogH1: 'Le blog WhatsApp des entreprises marocaines',
    blogLead: "Campagnes, rappels, relances, agent IA : des guides concrets, écrits pour le Maroc.",
    nav: [['Fonctionnalités', '#fonctions'], ['Tarifs', '#tarifs'], ['FAQ', '#faq']],
    start: 'Commencer', login: 'Se connecter', short: 'En bref', faq: 'Questions fréquentes', related: 'À lire aussi',
    read: 'min de lecture', updated: 'Mis à jour le', published: 'Publié le', team: 'Équipe Manteo',
    ctaTitle: 'Essayez Manteo 14 jours gratuitement',
    ctaText: "Rappels, campagnes et agent IA qui répond en français et en darija, sur l'API officielle de WhatsApp. 299 MAD par mois ensuite, sans engagement.",
    ctaDemo: 'Demander une démo sur WhatsApp', demoText: 'Bonjour, je souhaite une démo de Manteo',
    footer: "La plateforme WhatsApp Business pour les entreprises marocaines. Un produit de MFP Solutions.",
    legal: [['Confidentialité', 'confidentialite.html'], ['Conditions', 'conditions.html']],
    rights: '© 2026 MFP SOLUTIONS SARL AU', tm: 'WhatsApp est une marque de Meta Platforms, Inc.',
    all: 'Tous les articles', dateFmt: 'fr-FR', switchLabel: 'English', switchTo: 'en/blog/',
  },
  en: {
    htmlLang: 'en-ZA', ogLocale: 'en_ZA', base: 'en/blog/', home: 'en/', homeLabel: 'Home',
    blogName: 'Manteo Blog', blogTitle: 'Manteo Blog · WhatsApp for business in South Africa',
    blogDesc: "Practical guides for South African businesses on WhatsApp campaigns, automations, AI replies and POPIA, using Meta's official WhatsApp API.",
    blogH1: 'WhatsApp for business, explained',
    blogLead: 'Campaigns, reminders, follow-ups and AI replies: practical guides for South African businesses.',
    nav: [['Features', '#fonctions'], ['Pricing', '#tarifs'], ['FAQ', '#faq']],
    start: 'Get started', login: 'Log in', short: 'Short answer', faq: 'FAQ', related: 'Keep reading',
    read: 'min read', updated: 'Updated', published: 'Published', team: 'Manteo team',
    ctaTitle: 'Try Manteo free for 14 days',
    ctaText: "Campaigns, reminders and an AI assistant that replies in any language, even to voice notes, on WhatsApp's official API. No contract.",
    ctaDemo: 'Ask for a demo on WhatsApp', demoText: "Hi, I'd like a demo of Manteo",
    footer: 'The WhatsApp Business platform by MFP Solutions.',
    legal: [['Privacy', 'en/confidentialite.html'], ['Terms', 'en/conditions.html']],
    rights: '© 2026 MFP SOLUTIONS SARL AU', tm: 'WhatsApp is a trademark of Meta Platforms, Inc.',
    all: 'All articles', dateFmt: 'en-ZA', switchLabel: 'Français', switchTo: 'blog/',
  },
};

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const stripTags = s => s.replace(/<[^>]+>/g, ' ');
const fmtDate = (d, lang) => new Date(d + 'T12:00:00Z').toLocaleDateString(L[lang].dateFmt, { day: 'numeric', month: 'long', year: 'numeric' });
const rel = depth => '../'.repeat(depth); // path from a page back to site root
const jsonld = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;

function readPosts(lang) {
  const dir = join(ROOT, 'blog-src', lang);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter(f => f.endsWith('.html')).map(f => {
    const raw = readFileSync(join(dir, f), 'utf8');
    const m = raw.match(/^---json\s*\n([\s\S]*?)\n---\s*\n([\s\S]*)$/);
    if (!m) throw new Error(`Missing front matter in ${lang}/${f}`);
    const fm = JSON.parse(m[1]);
    for (const k of ['slug', 'title', 'metaTitle', 'description', 'answer', 'date']) if (!fm[k]) throw new Error(`${lang}/${f}: missing ${k}`);
    if (/\u2014/.test(raw)) throw new Error(`${lang}/${f}: contains an em dash`);
    if (fm.draft) return null;
    const words = stripTags(m[2] + ' ' + fm.answer).split(/\s+/).filter(Boolean).length;
    return { ...fm, lang, body: m[2].trim(), words, minutes: Math.max(2, Math.round(words / 220)), url: `${SITE}/${L[lang].base}${fm.slug}/` };
  }).filter(Boolean).sort((a, b) => (b.date + b.slug).localeCompare(a.date + a.slug));
}

const CSS = `:root{--ink:#141a2a;--ink2:#111827;--muted:#6b7280;--line:#eceef2;--orange:#f67a31;--orange-soft:rgba(246,122,49,.07);--orange-line:rgba(246,122,49,.28);--green:#06664f;--grey:#f8f9fb}
*{box-sizing:border-box;margin:0;padding:0}body{font-family:Inter,system-ui,sans-serif;color:var(--ink);background:#fff;line-height:1.7;-webkit-font-smoothing:antialiased}
a{color:inherit}.wrap{max-width:1216px;margin:0 auto;padding:0 24px}
.nav{position:sticky;top:10px;z-index:20;margin:10px auto 0;max-width:1216px;padding:0 16px}
.nav-in{display:flex;align-items:center;justify-content:space-between;gap:16px;background:rgba(255,255,255,.92);backdrop-filter:blur(10px);border:1px solid var(--line);border-radius:999px;padding:10px 12px 10px 24px;box-shadow:0 4px 24px rgba(17,24,39,.06)}
.logo{display:flex;align-items:center;gap:10px;font-weight:700;font-size:18px;text-decoration:none}.logo svg{width:30px;height:30px}
.links{display:flex;gap:22px;font-size:13px;font-weight:500;color:var(--muted)}.links a{text-decoration:none}.links a:hover{color:var(--ink)}
.btn{display:inline-flex;align-items:center;gap:8px;font-weight:600;font-size:14px;border-radius:999px;padding:12px 22px;text-decoration:none}
.btn-dark{background:linear-gradient(180deg,#0a8a6e 0%,#06664f 100%);color:#fff;border:1px solid #055a46}.btn-ghost{border:1px solid var(--line);background:#fff}
.post{max-width:760px;margin:0 auto;padding:56px 24px 40px}.crumbs{font-size:13px;color:var(--muted);margin-bottom:18px}.crumbs a{text-decoration:none}.crumbs a:hover{color:var(--orange)}
.post h1{font-size:clamp(30px,4.6vw,44px);line-height:1.15;letter-spacing:-.02em;font-weight:800;color:var(--ink2);margin-bottom:14px}
.meta{font-size:13px;color:var(--muted);margin-bottom:28px}
.answer{background:var(--orange-soft);border:1px solid var(--orange-line);border-radius:16px;padding:20px 22px;margin:0 0 34px}
.answer strong.lbl{display:block;font-size:12px;letter-spacing:1.2px;text-transform:uppercase;color:var(--orange);margin-bottom:6px}
.body h2{font-size:26px;line-height:1.25;letter-spacing:-.01em;margin:42px 0 14px;color:var(--ink2)}.body h3{font-size:19px;margin:28px 0 10px;color:var(--ink2)}
.body p,.body ul,.body ol{margin:0 0 16px;font-size:17px}.body ul,.body ol{padding-left:24px}.body li{margin-bottom:8px}
.body a{color:var(--green);text-decoration:underline;text-underline-offset:3px}.body strong{color:var(--ink2)}
.body table{width:100%;border-collapse:collapse;margin:8px 0 22px;font-size:15px}.body th,.body td{border:1px solid var(--line);padding:10px 12px;text-align:left;vertical-align:top}.body th{background:var(--grey)}
.tablewrap{overflow-x:auto}
.body blockquote,.body .example{background:var(--grey);border-left:4px solid var(--green);border-radius:8px;padding:14px 18px;margin:0 0 18px;font-size:16px}
.cta{background:#0f1a17;color:#fff;border-radius:20px;padding:30px;margin:44px 0}.cta h2{color:#fff;margin:0 0 8px;font-size:24px}.cta p{color:#cfd8d4;margin-bottom:18px}
.cta .row{display:flex;gap:12px;flex-wrap:wrap}.cta .btn-ghost{background:transparent;color:#fff;border-color:#3a4a45}
.faq h2{font-size:26px;margin:44px 0 14px}.faq details{border:1px solid var(--line);border-radius:12px;padding:14px 18px;margin-bottom:10px}.faq summary{font-weight:600;cursor:pointer}.faq details p{margin-top:10px;color:#374151}
.related h2{font-size:22px;margin:40px 0 12px}.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px}
.card{display:block;border:1px solid var(--line);border-radius:16px;padding:20px;text-decoration:none;transition:box-shadow .2s}.card:hover{box-shadow:0 8px 24px rgba(17,24,39,.08)}
.card .k{font-size:12px;color:var(--orange);font-weight:600;letter-spacing:.8px;text-transform:uppercase}.card h3{font-size:18px;line-height:1.3;margin:8px 0;color:var(--ink2)}.card p{font-size:14px;color:var(--muted)}
.hub{max-width:1100px;margin:0 auto;padding:64px 24px}.hub h1{font-size:clamp(32px,5vw,52px);font-weight:800;letter-spacing:-.02em;line-height:1.1;margin-bottom:12px}.hub .lead{color:var(--muted);font-size:18px;margin-bottom:36px}
footer{border-top:1px solid var(--line);margin-top:40px;padding:40px 0;font-size:14px;color:var(--muted)}footer .row{display:flex;justify-content:space-between;gap:24px;flex-wrap:wrap}footer a{text-decoration:none;margin-right:16px}footer a:hover{color:var(--ink)}
@media(max-width:760px){.links{display:none}.nav-in{padding-left:16px}.body p,.body ul,.body ol{font-size:16px}}`;

const LOGO = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 1l5 10 10 5-10 5-5 10-5-10L1 16l10-5z" fill="#f67a31"/><circle cx="16" cy="16" r="4" fill="#fff"/></svg>';

function head({ lang, title, desc, url, depth, type = 'website', extra = '' }) {
  const r = rel(depth);
  return `<!doctype html>
<html lang="${L[lang].htmlLang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:site_name" content="Manteo">
<meta property="og:locale" content="${L[lang].ogLocale}">
<meta name="twitter:card" content="summary">
<link rel="icon" href="${r}favicon.svg" type="image/svg+xml">
<link rel="icon" href="${r}favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="${r}apple-touch-icon.png">
<link rel="alternate" type="application/rss+xml" title="${esc(L[lang].blogName)}" href="${SITE}/${L[lang].base}feed.xml">
${extra}<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${r}blog/blog.css">
</head>`;
}

function nav(lang, depth) {
  const t = L[lang], r = rel(depth), home = r + t.home;
  return `<header class="nav"><div class="nav-in">
  <a class="logo" href="${home}">${LOGO}Manteo</a>
  <nav class="links">${t.nav.map(([l, h]) => `<a href="${home}${h}">${l}</a>`).join('')}<a href="${r}${t.base}">Blog</a></nav>
  <a class="btn btn-dark" href="${SIGNUP}">${t.start}</a>
</div></header>`;
}

function foot(lang, depth) {
  const t = L[lang], r = rel(depth);
  return `<footer><div class="wrap"><div class="row">
  <div><a class="logo" href="${r + t.home}" style="margin-bottom:10px">${LOGO}Manteo</a><p>${t.footer}</p></div>
  <div><a href="${r + t.base}">Blog</a><a href="${r + t.switchTo}">${t.switchLabel}</a>${t.legal.map(([l, h]) => `<a href="${r + h}">${l}</a>`).join('')}<a href="${WA}">WhatsApp</a></div>
</div><p style="margin-top:20px">${t.rights} · ${t.tm}</p></div></footer>`;
}

function card(p, prefix) {
  return `<a class="card" href="${prefix}${p.slug}/"><span class="k">${esc(p.kicker || 'Guide')}</span><h3>${esc(p.title)}</h3><p>${esc(p.description)}</p></a>`;
}

function articlePage(p, posts) {
  const t = L[p.lang], depth = p.lang === 'fr' ? 2 : 3, r = rel(depth);
  const others = posts.filter(x => x.slug !== p.slug);
  const related = (p.related || []).map(s => others.find(x => x.slug === s)).filter(Boolean);
  for (const x of others) if (related.length < 3 && !related.includes(x)) related.push(x);
  const blogUrl = `${SITE}/${t.base}`;
  const schema = [
    { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: p.description, inLanguage: t.htmlLang,
      datePublished: p.date, dateModified: p.updated || p.date, mainEntityOfPage: p.url, url: p.url, wordCount: p.words,
      author: { '@type': 'Organization', name: t.team, url: SITE + '/' + t.home },
      publisher: { '@type': 'Organization', name: 'Manteo', url: SITE + '/', logo: { '@type': 'ImageObject', url: SITE + '/apple-touch-icon.png' }, parentOrganization: { '@type': 'Organization', name: 'MFP Solutions' } },
      about: p.about || undefined },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: t.homeLabel, item: SITE + '/' + t.home },
      { '@type': 'ListItem', position: 2, name: 'Blog', item: blogUrl },
      { '@type': 'ListItem', position: 3, name: p.title, item: p.url }] },
  ];
  if (p.faq?.length) schema.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: p.faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: stripTags(f.a).replace(/\s+/g, ' ').trim() } })) });
  const extra = `<meta property="article:published_time" content="${p.date}">\n<meta property="article:modified_time" content="${p.updated || p.date}">\n${schema.map(jsonld).join('\n')}\n`;
  const body = p.body.replaceAll('{{root}}', r).replaceAll('{{signup}}', SIGNUP).replaceAll('{{blog}}', r + t.base);
  return `${head({ lang: p.lang, title: p.metaTitle, desc: p.description, url: p.url, depth, type: 'article', extra })}
<body>
${nav(p.lang, depth)}
<main class="post">
  <div class="crumbs"><a href="${r + t.home}">${t.homeLabel}</a> › <a href="${r + t.base}">Blog</a></div>
  <article>
    <h1>${esc(p.title)}</h1>
    <p class="meta">${p.updated && p.updated !== p.date ? t.updated + ' ' + fmtDate(p.updated, p.lang) : t.published + ' ' + fmtDate(p.date, p.lang)} · ${p.minutes} ${t.read} · ${t.team}</p>
    <div class="answer"><strong class="lbl">${t.short}</strong>${p.answer}</div>
    <div class="body">
${body}
    </div>
    <section class="cta"><h2>${t.ctaTitle}</h2><p>${t.ctaText}</p><div class="row"><a class="btn btn-dark" href="${SIGNUP}">${t.start}</a><a class="btn btn-ghost" href="${WA}?text=${encodeURIComponent(t.demoText)}">${t.ctaDemo}</a></div></section>
    ${p.faq?.length ? `<section class="faq"><h2>${t.faq}</h2>${p.faq.map(f => `<details><summary>${esc(f.q)}</summary><p>${f.a}</p></details>`).join('')}</section>` : ''}
  </article>
  ${related.length ? `<section class="related"><h2>${t.related}</h2><div class="cards">${related.map(x => card(x, r + t.base)).join('')}</div></section>` : ''}
</main>
${foot(p.lang, depth)}
</body>
</html>
`;
}

function indexPage(lang, posts) {
  const t = L[lang], depth = lang === 'fr' ? 1 : 2, url = `${SITE}/${t.base}`;
  const alt = `<link rel="alternate" hreflang="fr-MA" href="${SITE}/blog/">\n<link rel="alternate" hreflang="en-ZA" href="${SITE}/en/blog/">\n<link rel="alternate" hreflang="x-default" href="${SITE}/blog/">\n`;
  const schema = { '@context': 'https://schema.org', '@type': 'Blog', name: t.blogName, url, inLanguage: t.htmlLang, description: t.blogDesc,
    publisher: { '@type': 'Organization', name: 'Manteo', url: SITE + '/' },
    blogPost: posts.map(p => ({ '@type': 'BlogPosting', headline: p.title, url: p.url, datePublished: p.date })) };
  return `${head({ lang, title: t.blogTitle, desc: t.blogDesc, url, depth, extra: alt + jsonld(schema) + '\n' })}
<body>
${nav(lang, depth)}
<main class="hub">
  <h1>${t.blogH1}</h1>
  <p class="lead">${t.blogLead}</p>
  <div class="cards">${posts.map(p => card(p, '')).join('')}</div>
</main>
${foot(lang, depth)}
</body>
</html>
`;
}

function feed(lang, posts) {
  const t = L[lang];
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>${esc(t.blogName)}</title><link>${SITE}/${t.base}</link><description>${esc(t.blogDesc)}</description><language>${t.htmlLang}</language>
${posts.map(p => `<item><title>${esc(p.title)}</title><link>${p.url}</link><guid>${p.url}</guid><pubDate>${new Date(p.date + 'T08:00:00Z').toUTCString()}</pubDate><description>${esc(p.description)}</description></item>`).join('\n')}
</channel></rss>
`;
}

function sitemap(all) {
  const today = new Date().toISOString().slice(0, 10);
  const pages = [
    [''], ['en/'], ['blog/', all.fr[0]?.date || today], ['en/blog/', all.en[0]?.date || today],
    ['confidentialite.html'], ['conditions.html'], ['suppression-donnees.html'],
    ['en/confidentialite.html'], ['en/conditions.html'], ['en/suppression-donnees.html'],
  ];
  const urls = pages.map(([p, d]) => `<url><loc>${SITE}/${p}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`);
  for (const p of [...all.fr, ...all.en]) urls.push(`<url><loc>${p.url}</loc><lastmod>${p.updated || p.date}</lastmod></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

function llms(all) {
  const head = readFileSync(join(ROOT, 'scripts', 'llms-intro.md'), 'utf8').trim();
  const list = (ps) => ps.map(p => `- [${p.title}](${p.url}): ${p.description}`).join('\n');
  return `${head}\n\n## Articles en français (Maroc)\n\n${list(all.fr) || '- (aucun pour le moment)'}\n\n## Articles in English (South Africa)\n\n${list(all.en) || '- (none yet)'}\n`;
}

const all = { fr: readPosts('fr'), en: readPosts('en') };
writeFileSync(join(ROOT, 'blog', 'blog.css'), CSS + '\n');
for (const lang of ['fr', 'en']) {
  const base = join(ROOT, L[lang].base);
  mkdirSync(base, { recursive: true });
  writeFileSync(join(base, 'index.html'), indexPage(lang, all[lang]));
  writeFileSync(join(base, 'feed.xml'), feed(lang, all[lang]));
  for (const p of all[lang]) {
    mkdirSync(join(base, p.slug), { recursive: true });
    writeFileSync(join(base, p.slug, 'index.html'), articlePage(p, all[lang]));
  }
}
writeFileSync(join(ROOT, 'sitemap.xml'), sitemap(all));
writeFileSync(join(ROOT, 'llms.txt'), llms(all));
console.log(`Built ${all.fr.length} French and ${all.en.length} English articles.`);
