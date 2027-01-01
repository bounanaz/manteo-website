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
    blogH1: 'WhatsApp pour les entreprises au Maroc',
    blogLead: "Des guides pratiques sur les campagnes, les rappels et les réponses automatiques, écrits par l'équipe Manteo.",
    nav: [['Fonctionnalités', '#fonctions'], ['Tarifs', '#tarifs'], ['FAQ', '#faq']],
    start: 'Commencer', ctaStart: "Démarrer l'essai gratuit", login: 'Se connecter', short: 'En bref', faq: 'Questions fréquentes', related: 'À lire aussi',
    read: 'min de lecture', updated: 'Mis à jour le', published: 'Publié le', team: 'Équipe Manteo',
    ctaTitle: 'Essayez Manteo 14 jours gratuitement',
    ctaText: "Rappels, campagnes et un agent IA qui répond en français et en darija, sur l'API officielle de WhatsApp. Ensuite 299 MAD par mois, sans engagement.",
    ctaDemo: 'Demander une démo sur WhatsApp', demoText: 'Bonjour, je souhaite une démo de Manteo',
    footer: "La plateforme WhatsApp Business pour les entreprises marocaines. Un produit de MFP Solutions.",
    legal: [['Confidentialité', 'confidentialite.html'], ['Conditions', 'conditions.html']],
    rights: '© 2027 MFP SOLUTIONS SARL AU', tm: 'WhatsApp est une marque de Meta Platforms, Inc.',
    all: 'Tous les articles', dateFmt: 'fr-FR', switchLabel: 'English', switchTo: 'en/blog/',
  },
  en: {
    htmlLang: 'en-ZA', ogLocale: 'en_ZA', base: 'en/blog/', home: 'za/', homeLabel: 'Home', signup: 'https://app.manteo.io/#/signup?region=intl&lang=en',
    blogName: 'Manteo Blog', blogTitle: 'Manteo Blog · WhatsApp for business in South Africa',
    blogDesc: "Practical guides for South African businesses on WhatsApp campaigns, automations, AI replies and POPIA, using Meta's official WhatsApp API.",
    blogH1: 'WhatsApp for business in South Africa',
    blogLead: 'Practical guides to campaigns, reminders and automated replies, from the Manteo team.',
    nav: [['Features', '#fonctions'], ['Pricing', '#tarifs'], ['FAQ', '#faq']],
    start: 'Get started', ctaStart: 'Start your free trial', login: 'Log in', short: 'Short answer', faq: 'FAQ', related: 'Keep reading',
    read: 'min read', updated: 'Updated', published: 'Published', team: 'Manteo team',
    ctaTitle: 'Try Manteo free for 14 days',
    ctaText: "Campaigns, reminders and an AI assistant that replies in any language, even to voice notes, on WhatsApp's official API. No contract.",
    ctaDemo: 'Ask for a demo on WhatsApp', demoText: "Hi, I'd like a demo of Manteo",
    footer: 'The WhatsApp Business platform by MFP Solutions.',
    legal: [['Privacy', 'en/confidentialite.html'], ['Terms', 'en/conditions.html']],
    rights: '© 2027 MFP SOLUTIONS SARL AU', tm: 'WhatsApp is a trademark of Meta Platforms, Inc.',
    all: 'All articles', dateFmt: 'en-ZA', switchLabel: 'Français', switchTo: 'blog/',
  },
};

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const stripTags = s => s.replace(/<[^>]+>/g, ' ');
const fmtDate = (d, lang) => new Date(d + 'T12:00:00Z').toLocaleDateString(L[lang].dateFmt, { day: 'numeric', month: 'long', year: 'numeric' });
const rel = depth => '../'.repeat(depth); // path from a page back to site root
// Posts dated after today (Casablanca time) are scheduled: they are left out of every page, list, feed and sitemap
// until their day. BUILD_DATE=YYYY-MM-DD overrides today, to preview a later day locally.
const TODAY = process.env.BUILD_DATE || new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Casablanca', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const scheduled = { fr: [], en: [] };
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
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fm.date)) throw new Error(`${lang}/${f}: date must be YYYY-MM-DD`);
    if (fm.date > TODAY) { scheduled[lang].push(`${fm.date} ${fm.slug}`); return null; }
    const words = stripTags(m[2] + ' ' + fm.answer).split(/\s+/).filter(Boolean).length;
    return { ...fm, lang, body: m[2].trim(), words, minutes: Math.max(2, Math.round(words / 220)), url: `${SITE}/${L[lang].base}${fm.slug}/` };
  }).filter(Boolean).sort((a, b) => (b.date + b.slug).localeCompare(a.date + a.slug));
}

const CSS = `:root{--ink:#15171c;--text:#353841;--muted:#6b6f78;--faint:#8f949c;--line:#e8e9ed;--green:#06664f;--paper:#f5f3ef}
*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-text-size-adjust:100%}
body{font-family:Inter,system-ui,-apple-system,sans-serif;color:var(--text);background:#fff;line-height:1.7;-webkit-font-smoothing:antialiased}
a{color:inherit}
.bar{border-bottom:1px solid var(--line)}
.bar-in{max-width:1120px;margin:0 auto;padding:0 24px;height:68px;display:flex;align-items:center;justify-content:space-between;gap:24px}
.logo{display:inline-flex;align-items:center;gap:9px;font-weight:600;font-size:17px;letter-spacing:-.01em;color:var(--ink);text-decoration:none}.logo svg{width:24px;height:24px}
.bar nav{display:flex;align-items:center;gap:28px;font-size:14px;color:var(--muted)}.bar nav a{text-decoration:none}.bar nav a:hover,.bar nav a[aria-current]{color:var(--ink)}
.bar .go{color:#fff;background:var(--green);padding:8px 14px;border-radius:8px;font-weight:500}.bar .go:hover{color:#fff;background:#05543f}
.post{max-width:688px;margin:0 auto;padding:72px 24px 24px}
.back{display:inline-block;font-size:14px;color:var(--muted);text-decoration:none;margin-bottom:28px}.back:hover{color:var(--ink)}
.post h1{font-size:clamp(32px,4.8vw,46px);line-height:1.12;letter-spacing:-.028em;font-weight:650;color:var(--ink);text-wrap:balance}
.byline{font-size:14px;color:var(--muted);margin:24px 0 40px;padding-bottom:32px;border-bottom:1px solid var(--line)}
.summary{border-left:2px solid var(--ink);padding:2px 0 2px 22px;margin:0 0 48px}
.summary .lbl{display:block;font-size:13px;font-weight:600;color:var(--ink);margin-bottom:6px}
.summary p{font-size:18px;line-height:1.65;color:var(--text)}
.body>p,.body li{font-size:18px;line-height:1.75}
.body p,.body ul,.body ol{margin:0 0 22px}.body ul,.body ol{padding-left:22px}.body li{margin-bottom:8px}.body li::marker{color:var(--faint)}
.body h2{font-size:27px;line-height:1.25;letter-spacing:-.018em;font-weight:600;color:var(--ink);margin:64px 0 18px;text-wrap:balance}
.body h3{font-size:19px;line-height:1.35;letter-spacing:-.01em;font-weight:600;color:var(--ink);margin:40px 0 10px}
.body a,.faq a{color:var(--ink);text-decoration:underline;text-decoration-color:#c5c8ce;text-decoration-thickness:1px;text-underline-offset:4px}.body a:hover,.faq a:hover{text-decoration-color:var(--ink)}
.body strong{font-weight:600;color:var(--ink)}
.tablewrap{overflow-x:auto;margin:8px 0 28px}
.body table{width:100%;border-collapse:collapse;font-size:15px;line-height:1.55;min-width:560px}
.body th{text-align:left;font-size:13px;font-weight:500;color:var(--muted);padding:0 20px 10px 0;border-bottom:1px solid var(--ink)}
.body td{padding:16px 20px 16px 0;border-bottom:1px solid var(--line);vertical-align:top}.body td:first-child{color:var(--ink);font-weight:500;width:34%}
.msg{margin:28px 0 30px;background:var(--paper);border-radius:12px;padding:22px}
.bubble{background:#fff;border-radius:10px;max-width:440px;padding:12px 14px;font-size:15.5px;line-height:1.55;color:var(--ink);box-shadow:0 1px 1px rgba(20,20,20,.06)}
.msg-btns{display:flex;margin:12px -14px -12px;border-top:1px solid var(--line)}.msg-btns span{flex:1;text-align:center;padding:9px 6px;font-size:14px;color:#0a7cbd}.msg-btns span+span{border-left:1px solid var(--line)}
.msg-note{display:block;margin-top:8px;font-size:13px;color:var(--muted)}
.msg figcaption{font-size:13px;color:var(--muted);margin-top:12px}
.cta{margin:72px 0 0;padding:36px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.cta h2{font-size:22px;letter-spacing:-.015em;font-weight:600;color:var(--ink);margin-bottom:8px}.cta p{font-size:16px;color:var(--muted);max-width:560px;margin-bottom:22px}
.cta .row{display:flex;align-items:center;gap:24px;flex-wrap:wrap;font-size:15px}
.cta .primary{background:var(--green);color:#fff;text-decoration:none;padding:11px 18px;border-radius:8px;font-weight:500}.cta .primary:hover{background:#05543f}
.cta .text{color:var(--ink);text-decoration:underline;text-decoration-color:#c5c8ce;text-underline-offset:4px}
.faq{margin-top:64px}.faq h2,.related h2{font-size:22px;letter-spacing:-.015em;font-weight:600;color:var(--ink);margin-bottom:12px}
.faq details{border-bottom:1px solid var(--line)}.faq summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;gap:24px;padding:18px 0;font-size:17px;font-weight:500;color:var(--ink)}
.faq summary::-webkit-details-marker{display:none}.faq summary::after{content:"+";color:var(--faint);font-weight:400}.faq details[open] summary::after{content:"\\2212"}
.faq details p{font-size:16px;line-height:1.7;color:var(--text);padding:0 0 20px}
.related{max-width:688px;margin:64px auto 0;padding:0 24px}
.hub{max-width:760px;margin:0 auto;padding:88px 24px 24px}
.hub h1{font-size:clamp(34px,5vw,48px);line-height:1.1;letter-spacing:-.03em;font-weight:650;color:var(--ink);text-wrap:balance}
.hub .lead{font-size:19px;line-height:1.6;color:var(--muted);max-width:560px;margin-top:18px}
.list{margin-top:56px;border-top:1px solid var(--line)}
.entry{display:block;text-decoration:none;padding:30px 0;border-bottom:1px solid var(--line)}
.entry time{font-size:13px;color:var(--faint)}
.entry h2,.entry h3{font-size:23px;line-height:1.3;letter-spacing:-.018em;font-weight:600;color:var(--ink);margin:6px 0 8px;text-wrap:balance}
.entry p{font-size:16px;line-height:1.6;color:var(--muted);max-width:620px}
.entry:hover h2,.entry:hover h3{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:5px;text-decoration-color:#c5c8ce}
.related .list{margin-top:8px}.related .entry h3{font-size:19px}
footer{margin-top:96px;border-top:1px solid var(--line)}
.foot-in{max-width:1120px;margin:0 auto;padding:40px 24px 48px;display:flex;justify-content:space-between;gap:32px;flex-wrap:wrap;font-size:14px;color:var(--muted)}
.foot-in nav{display:flex;gap:22px;flex-wrap:wrap}.foot-in nav a{text-decoration:none}.foot-in nav a:hover{color:var(--ink)}
.foot-in .fine{flex-basis:100%;font-size:13px;color:var(--faint)}
@media(max-width:720px){.bar nav .opt{display:none}.bar nav{gap:18px}.post{padding-top:48px}.hub{padding-top:56px}.body>p,.body li,.summary p{font-size:17px}.body h2{font-size:24px;margin-top:52px}.msg{padding:14px}}`;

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
<link rel="icon" href="${r}favicon.svg?v=2" type="image/svg+xml">
<link rel="icon" href="${r}favicon-32.png?v=2" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="${r}apple-touch-icon.png?v=2">
<link rel="alternate" type="application/rss+xml" title="${esc(L[lang].blogName)}" href="${SITE}/${L[lang].base}feed.xml">
${extra}<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400..700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${r}blog/blog.css">
</head>`;
}

function nav(lang, depth, here = '') {
  const t = L[lang], r = rel(depth), home = r + t.home;
  return `<header class="bar"><div class="bar-in">
  <a class="logo" href="${home}">${LOGO}Manteo</a>
  <nav>${t.nav.map(([l, h]) => `<a class="opt" href="${home}${h}">${l}</a>`).join('')}<a href="${r}${t.base}"${here === 'blog' ? ' aria-current="page"' : ''}>Blog</a><a class="go" href="${t.signup || SIGNUP}">${t.start}</a></nav>
</div></header>`;
}

function foot(lang, depth) {
  const t = L[lang], r = rel(depth);
  return `<footer><div class="foot-in">
  <div><a class="logo" href="${r + t.home}">${LOGO}Manteo</a><p style="margin-top:10px">${t.footer}</p></div>
  <nav><a href="${r + t.base}">Blog</a><a href="${r + t.switchTo}">${t.switchLabel}</a>${t.legal.map(([l, h]) => `<a href="${r + h}">${l}</a>`).join('')}<a href="${WA}">WhatsApp</a></nav>
  <p class="fine">${t.rights} · ${t.tm}</p>
</div></footer>`;
}

function entry(p, prefix, tag = 'h2') {
  return `<a class="entry" href="${prefix}${p.slug}/"><time datetime="${p.date}">${fmtDate(p.date, p.lang)}</time><${tag}>${esc(p.title)}</${tag}><p>${esc(p.description)}</p></a>`;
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
  // A link to a post that isn't published yet keeps its words but loses the link until that post goes live.
  const live = new Set(posts.map(x => x.slug));
  const unlinkFuture = html => html.replace(/<a href="\{\{blog\}\}([a-z0-9-]+)\/"[^>]*>([\s\S]*?)<\/a>/g, (m, slug, text) => live.has(slug) ? m : text);
  const body = unlinkFuture(p.body).replaceAll('{{root}}#', r + t.home + '#').replaceAll('{{root}}', r).replaceAll('{{signup}}', t.signup || SIGNUP).replaceAll('{{blog}}', r + t.base);
  const when = p.updated && p.updated !== p.date ? `${t.updated} ${fmtDate(p.updated, p.lang)}` : fmtDate(p.date, p.lang);
  return `${head({ lang: p.lang, title: p.metaTitle, desc: p.description, url: p.url, depth, type: 'article', extra })}
<body>
${nav(p.lang, depth, 'blog')}
<main>
<article class="post">
  <a class="back" href="${r + t.base}">${t.blogName}</a>
  <h1>${esc(p.title)}</h1>
  <p class="byline">${t.team} · <time datetime="${p.updated || p.date}">${when}</time> · ${p.minutes} ${t.read}</p>
  <div class="summary"><span class="lbl">${t.short}</span>${p.answer}</div>
  <div class="body">
${body}
  </div>
  <section class="cta"><h2>${t.ctaTitle}</h2><p>${t.ctaText}</p><div class="row"><a class="primary" href="${t.signup || SIGNUP}">${t.ctaStart}</a><a class="text" href="${WA}?text=${encodeURIComponent(t.demoText)}">${t.ctaDemo}</a></div></section>
  ${p.faq?.length ? `<section class="faq"><h2>${t.faq}</h2>${p.faq.map(f => `<details><summary>${esc(f.q)}</summary><p>${f.a}</p></details>`).join('')}</section>` : ''}
</article>
${related.length ? `<section class="related"><h2>${t.related}</h2><div class="list">${related.map(x => entry(x, r + t.base, 'h3')).join('')}</div></section>` : ''}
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
${nav(lang, depth, 'blog')}
<main class="hub">
  <h1>${t.blogH1}</h1>
  <p class="lead">${t.blogLead}</p>
  <div class="list">${posts.map(p => entry(p, '')).join('')}</div>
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
    [''], ['en/'], ['global/'], ['za/'], ['blog/', all.fr[0]?.date || today], ['en/blog/', all.en[0]?.date || today],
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
console.log(`Built ${all.fr.length} French and ${all.en.length} English articles for ${TODAY}.`);
for (const lang of ['fr', 'en']) if (scheduled[lang].length) console.log(`Scheduled (${lang}): ${scheduled[lang].sort().join(', ')}`);
