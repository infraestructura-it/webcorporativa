/**
 * build-site.js
 * Reads all content/*.json files and builds the static index.html
 * Also generates content/index.json (manifest of all articles)
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT        = path.resolve(__dirname, '..');
const CONTENT_DIR = path.join(ROOT, 'content');
const PUBLIC_DIR  = path.join(ROOT, 'ia');

// ── Load all content files ────────────────────────────────────────────────────
function loadAllContent() {
  const files = fs.readdirSync(CONTENT_DIR)
    .filter(f => f.match(/^\d{4}-\d{2}-\d{2}\.json$/))
    .sort()
    .reverse()
    .slice(0, 10); // máximo 10 días para evitar timeout

  const days = files.map(f => {
    const raw = fs.readFileSync(path.join(CONTENT_DIR, f), 'utf8');
    return JSON.parse(raw);
  }).filter(d => d.articles && d.articles.length > 0); // ignorar días sin artículos

  return days;
}

// ── Format date in Spanish ────────────────────────────────────────────────────
function formatDateES(isoDate) {
  const d = new Date(isoDate + 'T12:00:00Z');
  return d.toLocaleDateString('es-CO', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    timeZone: 'America/Bogota'
  });
}

// ── Article card HTML ─────────────────────────────────────────────────────────
function articleCard(article, featured = false) {
  const brandBadge = article.brand
    ? `<span class="card-brand" style="border-color:${article.category_color}50;color:${article.category_color}">
         <svg width="8" height="8" viewBox="0 0 8 8"><circle cx="4" cy="4" r="3" fill="currentColor" opacity=".4"/><circle cx="4" cy="4" r="1.5" fill="currentColor"/></svg>
         ${article.brand}
       </span>`
    : '';

  const sourceNote = article.source_title
    ? `<p class="card-source">📰 Fuente: <em>${article.source_title}</em></p>`
    : '';

  return `
  <article class="article-card ${featured ? 'featured' : ''}" data-category="${article.category_id}" data-date="${article.date}">
    <div class="card-header" style="--accent: ${article.category_color}">
      <div class="card-meta">
        <span class="card-icon">${article.category_icon}</span>
        <span class="card-category" style="color: ${article.category_color}">${article.category_label}</span>
        ${brandBadge}
        <span class="card-tag" style="border-color: ${article.category_color}40; color: ${article.category_color}">${article.tag}</span>
      </div>
      <span class="card-read">${article.read_time} min lectura</span>
    </div>
    <h3 class="card-title">${article.title}</h3>
    <p class="card-summary">${article.summary}</p>
    <div class="card-body" ${featured ? '' : 'style="display:none"'}>
      ${article.body}
      ${sourceNote}
    </div>
    <button class="card-toggle" onclick="toggleArticle(this)" data-open="false">
      <span class="toggle-text">Leer artículo</span>
      <svg class="toggle-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
    </button>
  </article>`;
}

// ── Day section HTML ──────────────────────────────────────────────────────────
function daySection(day, isToday) {
  const articles = day.articles || [];
  const dateLabel = isToday ? 'Hoy — ' + formatDateES(day.date) : formatDateES(day.date);

  return `
<section class="day-section ${isToday ? 'today' : ''}" id="day-${day.date}">
  <div class="day-header">
    <div class="day-label">
      ${isToday ? '<span class="today-badge">● HOY</span>' : ''}
      <span class="day-date">${dateLabel}</span>
    </div>
    <span class="day-count">${articles.length} artículos</span>
  </div>
  <div class="articles-grid">
    ${articles.map((a, i) => articleCard(a, isToday && i === 0)).join('\n')}
  </div>
</section>`;
}

// ── Full HTML page ────────────────────────────────────────────────────────────
function buildHTML(allDays) {
  // Fecha en Colombia, igual que generate-content.js
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });

  const totalArticles = allDays.reduce((sum, d) => sum + (d.articles?.length || 0), 0);
  const lastUpdate = allDays[0]?.generated_at
    ? new Date(allDays[0].generated_at).toLocaleString('es-CO', { timeZone: 'America/Bogota' })
    : '—';

  const categoryCounts = {};
  allDays.forEach(d => d.articles?.forEach(a => {
    categoryCounts[a.category_id] = (categoryCounts[a.category_id] || 0) + 1;
  }));

  const CATEGORIES = [
    { id: 'all',        label: 'Todos',                  icon: '◎',  color: '#00d4ff' },
    { id: 'news',       label: 'Noticias & Marcas',       icon: '📡', color: '#00d4ff' },
    { id: 'solar_news', label: 'Solar & Almacenamiento',  icon: '☀️', color: '#f59e0b' },
    { id: 'technical',  label: 'Técnicos',                icon: '⚙️', color: '#7c3aed' },
    { id: 'tips',       label: 'Tips IoT & Infra',        icon: '💡', color: '#00ffcc' },
    { id: 'usecase',    label: 'Casos de Uso IA',         icon: '🧠', color: '#f97316' },
  ];

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="description" content="InfraestructuraIT — Avances diarios en Inteligencia Artificial, IoT e infraestructura tecnológica. Contenido generado con IA, actualizado cada día.">
<meta property="og:title" content="InfraestructuraIT — IA & Avances Diarios">
<meta property="og:description" content="Noticias, artículos técnicos, tips IoT y casos de uso de IA en Data Centers. Actualizado automáticamente cada día.">
<title>IA & Avances — InfraestructuraIT</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@500;700&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="css/ai-blog.css">
<link rel="icon" type="image/png" href="/assets/favicon.png">
  <style id="sn-css">
    /* ── NAV UNIFICADO (igual en todas las páginas) ── */
    .sn { position: sticky; top: 0; z-index: 200; background: rgba(8,11,16,.72); backdrop-filter: saturate(160%) blur(16px); -webkit-backdrop-filter: saturate(160%) blur(16px); border-bottom: 1px solid rgba(30,45,66,.7); font-family: 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif; }
    .sn-in { max-width: 1200px; margin: 0 auto; padding: 0 1.5rem; height: 64px; display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
    .sn-logo { display: flex; align-items: center; gap: .55rem; font-family: 'Space Grotesk', system-ui, sans-serif; font-size: 1rem; font-weight: 700; color: #e2e8f0; text-decoration: none; letter-spacing: 0; text-transform: none; }
    .sn-logo img { width: 40px; height: 40px; border-radius: 8px; border: 1px solid #2a3d57; box-shadow: 0 0 18px rgba(0,212,255,.25); }
    .sn-logo span { color: #00d4ff; }
    .sn-links { display: flex; gap: .25rem; list-style: none; margin: 0; padding: 0; align-items: center; }
    .sn-links > li { position: relative; }
    .sn-links a, .sn-dd-btn { font-family: inherit; font-size: .85rem; font-weight: 400; letter-spacing: 0; text-transform: none; color: #8193ab; text-decoration: none; padding: .4rem .7rem; border-radius: 8px; transition: color .2s, background .2s; background: none; border: 0; cursor: pointer; display: inline-flex; align-items: center; gap: .3rem; }
    .sn-links a:hover, .sn-dd-btn:hover { color: #e2e8f0; background: rgba(255,255,255,.04); }
    .sn-links a.on, .sn-dd-btn.on { color: #00d4ff; }
    .sn-dd-btn::after { content: ''; width: 6px; height: 6px; border-right: 1.5px solid currentColor; border-bottom: 1.5px solid currentColor; transform: rotate(45deg) translateY(-2px); }
    .sn-dd { position: absolute; top: calc(100% + 8px); left: 50%; transform: translateX(-50%) translateY(6px); min-width: 280px; padding: .5rem; list-style: none; margin: 0; background: rgba(12,18,28,.98); border: 1px solid #2a3d57; border-radius: 14px; box-shadow: 0 24px 60px -20px rgba(0,0,0,.8); opacity: 0; visibility: hidden; transition: opacity .2s, transform .2s, visibility .2s; }
    .sn-dd::before { content: ''; position: absolute; top: -10px; left: 0; right: 0; height: 10px; }
    .sn-links > li:hover .sn-dd, .sn-links > li:focus-within .sn-dd { opacity: 1; visibility: visible; transform: translateX(-50%); }
    .sn-dd a { display: flex; flex-direction: column; align-items: flex-start; gap: .1rem; padding: .6rem .75rem; border-radius: 10px; color: #e2e8f0; }
    .sn-dd a b { font-weight: 600; font-size: .88rem; display: flex; align-items: center; gap: .5rem; }
    .sn-dd a b i { width: 8px; height: 8px; border-radius: 50%; background: var(--c); box-shadow: 0 0 8px var(--c); display: inline-block; }
    .sn-dd a small { color: #8193ab; font-size: .78rem; padding-left: 1rem; }
    .sn-dd a.on b { color: var(--c); }
    .sn-right { display: flex; align-items: center; gap: .5rem; }
    .sn-wa { width: 38px; height: 38px; border-radius: 999px; display: grid; place-items: center; color: #25d366; border: 1px solid #2a3d57; transition: border-color .2s, background .2s; }
    .sn-wa:hover { border-color: #25d366; background: rgba(37,211,102,.08); }
    .sn-wa svg { width: 18px; height: 18px; fill: currentColor; }
    .sn-cta { font-family: inherit; font-size: .85rem; font-weight: 600; letter-spacing: 0; text-transform: none; padding: .5rem 1rem; background: #e2e8f0; color: #080b10; text-decoration: none; border-radius: 999px; transition: transform .2s, box-shadow .2s; }
    .sn-cta:hover { transform: translateY(-1px); box-shadow: 0 6px 24px rgba(0,212,255,.25); }
    .sn-toggle { display: none; background: none; border: 1px solid #1e2d42; color: #e2e8f0; border-radius: 8px; width: 38px; height: 38px; cursor: pointer; font-size: 1.1rem; place-items: center; }
    @media (max-width: 920px) {
      .sn-toggle { display: grid; }
      .sn-links { display: none; position: absolute; top: 64px; left: 0; right: 0; flex-direction: column; align-items: stretch; padding: .75rem 1.5rem 1.25rem; background: rgba(8,11,16,.98); border-bottom: 1px solid #1e2d42; max-height: calc(100vh - 64px); overflow-y: auto; }
      .sn-links.open { display: flex; }
      .sn-links a, .sn-dd-btn { font-size: 1rem; padding: .7rem .5rem; width: 100%; }
      .sn-dd-btn::after { display: none; }
      .sn-dd { position: static; transform: none; opacity: 1; visibility: visible; min-width: 0; background: none; border: 0; box-shadow: none; padding: 0 0 .25rem .5rem; }
      .sn-links > li:hover .sn-dd, .sn-links > li:focus-within .sn-dd { transform: none; }
      .sn-dd a small { display: none; }
    }
    @media (max-width: 600px) { .sn-cta { display: none; } .hero h1 { font-size: 1.35rem; } }
    /* WhatsApp flotante */
    .wa-float { position: fixed; right: 20px; bottom: 20px; z-index: 300; width: 56px; height: 56px; border-radius: 50%; background: #25d366; color: #fff; display: grid; place-items: center; box-shadow: 0 10px 30px -8px rgba(37,211,102,.7); transition: transform .2s; }
    .wa-float:hover { transform: scale(1.07); }
    .wa-float svg { width: 28px; height: 28px; fill: currentColor; }
  </style>
</head>
<body>

<!-- NAV (igual a infraestructura-it.com) -->
<header class="sn">
  <div class="sn-in" role="navigation" aria-label="Principal">
    <a href="/index.html" class="sn-logo" aria-label="Infraestructura-IT — Inicio"><img src="/assets/logo-iit.png" alt="" width="30" height="30"><b style="font-weight:700">Infraestructura-<span>IT</span></b></a>
    <ul class="sn-links" id="sn-links">
      <li><button class="sn-dd-btn" type="button" aria-haspopup="true">Servicios</button>
        <ul class="sn-dd">
          <li><a href="/datacenter.html" style="--c:#00d4ff"><b><i></i>Datacenter</b><small>Racks, UPS y DCIM 24/7</small></a></li>
          <li><a href="/solar.html" style="--c:#f59e0b"><b><i></i>Energía solar</b><small>Off-grid, on-grid e híbrido</small></a></li>
          <li><a href="/redes.html" style="--c:#10b981"><b><i></i>Redes</b><small>LAN, WAN, WiFi 6 y NGFW</small></a></li>
          <li><a href="/iot.html" style="--c:#a78bfa"><b><i></i>IoT</b><small>ESP32, MQTT y Grafana</small></a></li>
          <li><a href="/ia.html" style="--c:#00d4ff"><b><i></i>IA</b><small>Claude API, RAG y agentes</small></a></li>
        </ul>
      </li>
      <li><a href="/index.html#proyectos">Proyectos</a></li>
      <li><a href="/casos.html">Casos</a></li>
      <li><a href="/index.html#proceso">Cómo trabajamos</a></li>
      <li><a href="/index.html#github">GitHub</a></li>
      <li><a href="/iit-chatbot/">Chatbot</a></li>
      <li><a href="/webcorporativa/" class="on">Blog</a></li>
    </ul>
    <div class="sn-right">
      <a href="https://wa.me/573502605543?text=Hola%20Infraestructura-IT%2C%20quiero%20informaci%C3%B3n" class="sn-wa" target="_blank" rel="noopener" aria-label="WhatsApp"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.5 14.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.4-1.5-.9-.8-1.5-1.8-1.6-2.1-.2-.3 0-.5.1-.6l.4-.5c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.2-.3-.3-.6-.4zM12 21.8c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A9.8 9.8 0 0 1 2.2 12C2.2 6.6 6.6 2.2 12 2.2c2.6 0 5.1 1 6.9 2.9a9.7 9.7 0 0 1 2.9 6.9c0 5.4-4.4 9.8-9.8 9.8zM20.3 3.7A11.8 11.8 0 0 0 12 .2C5.5.2.2 5.5.2 12c0 2.1.5 4.1 1.6 5.9L.1 24l6.3-1.7c1.7.9 3.7 1.4 5.6 1.4 6.5 0 11.8-5.3 11.8-11.8 0-3.1-1.2-6.1-3.5-8.2z"/></svg></a>
      <a href="mailto:proyectosing@infraestructura-it.com" class="sn-cta">Hablemos</a>
      <button class="sn-toggle" id="sn-toggle" type="button" aria-label="Abrir menú" aria-expanded="false" aria-controls="sn-links">☰</button>
    </div>
  </div>
</header>
<a href="https://wa.me/573502605543?text=Hola%20Infraestructura-IT%2C%20quiero%20informaci%C3%B3n" class="wa-float" target="_blank" rel="noopener" aria-label="Escríbenos por WhatsApp"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.5 14.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.4-1.5-.9-.8-1.5-1.8-1.6-2.1-.2-.3 0-.5.1-.6l.4-.5c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.2-.3-.3-.6-.4zM12 21.8c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A9.8 9.8 0 0 1 2.2 12C2.2 6.6 6.6 2.2 12 2.2c2.6 0 5.1 1 6.9 2.9a9.7 9.7 0 0 1 2.9 6.9c0 5.4-4.4 9.8-9.8 9.8zM20.3 3.7A11.8 11.8 0 0 0 12 .2C5.5.2.2 5.5.2 12c0 2.1.5 4.1 1.6 5.9L.1 24l6.3-1.7c1.7.9 3.7 1.4 5.6 1.4 6.5 0 11.8-5.3 11.8-11.8 0-3.1-1.2-6.1-3.5-8.2z"/></svg></a>
<script>
(function () {
  var t = document.getElementById('sn-toggle'), l = document.getElementById('sn-links');
  t.addEventListener('click', function () { var o = l.classList.toggle('open'); t.setAttribute('aria-expanded', o); });
  l.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', function () { l.classList.remove('open'); t.setAttribute('aria-expanded', false); }); });
})();
</script>

<!-- HERO -->
<header class="blog-hero">
  <div class="hero-inner">
    <div class="hero-eyebrow">Actualizado automáticamente · Generado con Claude AI</div>
    <h1 class="hero-title">IA & <span class="accent">Avances</span></h1>
    <p class="hero-desc">Noticias, artículos técnicos, tips y casos de uso en Inteligencia Artificial, IoT e infraestructura — publicados cada día de forma automática.</p>
    <div class="hero-stats">
      <div class="stat"><span class="stat-num">${totalArticles}</span><span class="stat-label">Artículos</span></div>
      <div class="stat"><span class="stat-num">${allDays.length}</span><span class="stat-label">Días</span></div>
      <div class="stat"><span class="stat-num">5</span><span class="stat-label">Categorías</span></div>
      <div class="stat"><span class="stat-num">24h</span><span class="stat-label">Ciclo</span></div>
    </div>
    <div class="last-update">Última actualización: <span>${lastUpdate}</span></div>
  </div>
  <div class="hero-grid" aria-hidden="true"></div>
</header>

<!-- FILTER BAR -->
<div class="filter-bar" id="filterBar">
  <div class="filter-inner">
    ${CATEGORIES.map(c => `
    <button class="filter-btn ${c.id === 'all' ? 'active' : ''}"
      onclick="filterBy('${c.id}', this)"
      style="--fc: ${c.color}">
      <span>${c.icon}</span>
      <span>${c.label}</span>
      ${c.id !== 'all' ? `<span class="filter-count">${categoryCounts[c.id] || 0}</span>` : ''}
    </button>`).join('')}

    <!-- Search -->
    <div class="search-wrap">
      <input type="search" id="searchInput" placeholder="Buscar artículos..." oninput="searchArticles(this.value)" />
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
    </div>
  </div>
</div>

<!-- CONTENT -->
<main class="blog-main" id="blogMain">
  <div class="content-wrap">
    ${allDays.map((day) => daySection(day, day.date === today)).join('\n')}

    ${allDays.length === 0 ? `
    <div class="empty-state">
      <div class="empty-icon">🤖</div>
      <h3>Generando primer contenido...</h3>
      <p>El sistema está procesando los artículos del día. Vuelve en unos minutos.</p>
    </div>` : ''}
  </div>

  <!-- SIDEBAR -->
  <aside class="blog-sidebar">
    <div class="sidebar-card">
      <div class="sidebar-title">Categorías</div>
      ${CATEGORIES.filter(c => c.id !== 'all').map(c => `
      <div class="sidebar-cat" onclick="filterBy('${c.id}')" style="--fc: ${c.color}">
        <span>${c.icon}</span>
        <span>${c.label}</span>
        <span class="sidebar-count">${categoryCounts[c.id] || 0}</span>
      </div>`).join('')}
    </div>

    <div class="sidebar-card">
      <div class="sidebar-title">Sobre este feed</div>
      <p class="sidebar-desc">
        Contenido generado automáticamente por <strong>Claude AI</strong> cada día a las 6am hora Colombia.<br><br>
        Temas: IA en infraestructura, IoT, Data Centers, energía solar y redes descentralizadas.
      </p>
    </div>

    <div class="sidebar-card cta-card">
      <div class="sidebar-title">¿Implementamos IA en tu empresa?</div>
      <p class="sidebar-desc">Llevamos estas tecnologías a tu infraestructura real.</p>
      <a href="mailto:proyectosing@infraestructura-it.com" class="cta-btn">Solicitar propuesta →</a>
    </div>

    <div class="sidebar-card">
      <div class="sidebar-title">Artículos recientes</div>
      ${allDays.slice(0, 3).flatMap(d => d.articles || []).slice(0, 6).map(a => `
      <div class="recent-item" onclick="jumpTo('day-${a.date}')">
        <span class="recent-icon">${a.category_icon}</span>
        <span class="recent-title">${a.title}</span>
      </div>`).join('')}
    </div>
  </aside>
</main>

<!-- FOOTER (igual a infraestructura-it.com) -->
<footer class="site-foot">
  <div class="wrap">
    <div class="foot">
      <div>
        <a href="/index.html" class="nav-logo"><img src="/assets/logo-iit.png" alt="" width="30" height="30" class="nav-logo-img"><span class="lt">Infraestructura-<span>IT</span></span></a>
        <p>Infraestructura crítica y plataformas propias para empresas en Colombia. Bogotá, desde 2016.</p>
        <div class="social">
          <a href="https://github.com/infraestructura-it" target="_blank" rel="noopener" aria-label="GitHub"><svg viewBox="0 0 16 16"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg></a>
          <a href="https://www.instagram.com/infraestructurait/" target="_blank" rel="noopener" aria-label="Instagram"><svg viewBox="0 0 24 24"><path d="M12 2.2c3.2 0 3.6 0 4.8.1 1.2.1 1.8.2 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1 .4 2.2.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 1.2-.2 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1 .4-2.2.4-1.3.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-1.2-.1-1.8-.2-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1-.4-2.2-.1-1.3-.1-1.6-.1-4.8s0-3.6.1-4.8c.1-1.2.2-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1-.4 2.2-.4 1.2-.1 1.6-.1 4.8-.1M12 0C8.7 0 8.3 0 7.1.1 5.8.1 4.9.3 4.1.6c-.8.3-1.5.7-2.1 1.4C1.3 2.6.9 3.3.6 4.1.3 4.9.1 5.8.1 7.1 0 8.3 0 8.7 0 12s0 3.7.1 4.9c.1 1.3.3 2.2.6 2.9.3.8.7 1.5 1.4 2.1.7.7 1.3 1.1 2.1 1.4.8.3 1.6.5 2.9.6 1.2.1 1.6.1 4.9.1s3.7 0 4.9-.1c1.3-.1 2.2-.3 2.9-.6.8-.3 1.5-.7 2.1-1.4.7-.7 1.1-1.3 1.4-2.1.3-.8.5-1.6.6-2.9.1-1.2.1-1.6.1-4.9s0-3.7-.1-4.9c-.1-1.3-.3-2.2-.6-2.9-.3-.8-.7-1.5-1.4-2.1C21.4 1.3 20.7.9 19.9.6 19.1.3 18.2.1 16.9.1 15.7 0 15.3 0 12 0zm0 5.8a6.2 6.2 0 1 0 0 12.4 6.2 6.2 0 0 0 0-12.4zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.4-11.8a1.4 1.4 0 1 0 0 2.9 1.4 1.4 0 0 0 0-2.9z"/></svg></a>
          <a href="https://www.linkedin.com/in/infraestructurait/" target="_blank" rel="noopener" aria-label="LinkedIn"><svg viewBox="0 0 24 24"><path d="M20.4 20.5h-3.6v-5.6c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9v5.7H9.4V9h3.4v1.6h.1c.5-.9 1.6-1.8 3.4-1.8 3.6 0 4.3 2.4 4.3 5.5v6.2zM5.3 7.4a2.1 2.1 0 1 1 0-4.2 2.1 2.1 0 0 1 0 4.2zM7.1 20.5H3.6V9h3.5v11.5zM22.2 0H1.8C.8 0 0 .8 0 1.7v20.6c0 .9.8 1.7 1.8 1.7h20.4c1 0 1.8-.8 1.8-1.7V1.7C24 .8 23.2 0 22.2 0z"/></svg></a>
          <a href="https://www.youtube.com/@infraestructura-it" target="_blank" rel="noopener" aria-label="YouTube"><svg viewBox="0 0 24 24"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z"/></svg></a>
          <a href="https://wa.me/573502605543?text=Hola%20Infraestructura-IT%2C%20quiero%20informaci%C3%B3n" target="_blank" rel="noopener" aria-label="WhatsApp"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.5 14.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.4-1.5-.9-.8-1.5-1.8-1.6-2.1-.2-.3 0-.5.1-.6l.4-.5c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.2-.3-.3-.6-.4zM12 21.8c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A9.8 9.8 0 0 1 2.2 12C2.2 6.6 6.6 2.2 12 2.2c2.6 0 5.1 1 6.9 2.9a9.7 9.7 0 0 1 2.9 6.9c0 5.4-4.4 9.8-9.8 9.8zM20.3 3.7A11.8 11.8 0 0 0 12 .2C5.5.2.2 5.5.2 12c0 2.1.5 4.1 1.6 5.9L.1 24l6.3-1.7c1.7.9 3.7 1.4 5.6 1.4 6.5 0 11.8-5.3 11.8-11.8 0-3.1-1.2-6.1-3.5-8.2z"/></svg></a>
        </div>
      </div>
      <div><h5>Servicios</h5><ul><li><a href="/datacenter.html">Datacenter</a></li><li><a href="/solar.html">Solar</a></li><li><a href="/redes.html">Redes</a></li><li><a href="/iot.html">IoT</a></li><li><a href="/ia.html">IA</a></li></ul></div>
      <div><h5>Proyectos</h5><ul><li><a href="https://hubzt.infraestructura-it.com">ZeroTier Hub</a></li><li><a href="https://hub.infraestructura-it.com:8443/">Tunnel Hub</a></li><li><a href="https://cargador.infraestructura-it.com">Electrolineras</a></li><li><a href="https://infraestructura-it.github.io/iit-ordenes-servicio-v2/">Órdenes de Servicio</a></li></ul></div>
      <div><h5>Empresa</h5><ul><li><a href="/casos.html">Casos de éxito</a></li><li><a href="/webcorporativa/">Blog</a></li><li><a href="/iit-chatbot/">Chatbot</a></li><li><a href="mailto:proyectosing@infraestructura-it.com">Contacto</a></li></ul></div>
    </div>
    <div class="foot-bottom">
      <span>© ${new Date().getFullYear()} Infraestructura-IT · Bogotá, Colombia</span>
      <span>infraestructura-it.com</span>
    </div>
  </div>
</footer>

<script src="js/ai-blog.js"></script>
</body>
</html>`;
}

// ── Main ──────────────────────────────────────────────────────────────────────
function main() {
  console.log('\n🔨 InfraestructuraIT — Site Builder');

  if (!fs.existsSync(PUBLIC_DIR)) fs.mkdirSync(PUBLIC_DIR, { recursive: true });

  const allDays = loadAllContent();
  console.log(`  ✓ Cargados ${allDays.length} días con contenido`);

  // Construir HTML base (rutas relativas para ia/)
  const html = buildHTML(allDays);

  // Escribir ia/index.html
  fs.writeFileSync(path.join(PUBLIC_DIR, 'index.html'), html, 'utf8');
  console.log(`  ✓ Construido ia/index.html`);

  // Copiar a raíz con rutas CSS/JS corregidas a ia/
  const rootHTML = html
    .replace('href="css/ai-blog.css"', 'href="ia/css/ai-blog.css"')
    .replace('src="js/ai-blog.js"',   'src="ia/js/ai-blog.js"');
  fs.writeFileSync(path.join(ROOT, 'index.html'), rootHTML, 'utf8');
  console.log(`  ✓ Copiado a index.html raíz (rutas corregidas)`);

  // Construir manifest
  const manifest = {
    last_build: new Date().toISOString(),
    total_days: allDays.length,
    total_articles: allDays.reduce((s, d) => s + (d.articles?.length || 0), 0),
    days: allDays.map(d => ({
      date: d.date,
      generated_at: d.generated_at,
      article_count: d.articles?.length || 0,
      articles: d.articles?.map(a => ({
        id: a.id,
        category_id: a.category_id,
        title: a.title,
        summary: a.summary,
        tag: a.tag,
        read_time: a.read_time
      }))
    }))
  };
  fs.writeFileSync(path.join(CONTENT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
  console.log(`  ✓ Construido content/manifest.json`);

  console.log(`\n✅ Sitio construido exitosamente\n`);
}

main();
