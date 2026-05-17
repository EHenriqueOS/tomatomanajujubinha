const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');
const cheerio = require('cheerio');

const app = express();
app.use(cors());
app.use(express.json());

const ELEMENTS = {
  shadow: { name: 'Shadow', wikiPage: 'Shadow', attrKey: 'shadow', minReq: 75, synergyOaths: ['visionshaper', 'blindseer'], synergyWeapons: ['medium', 'light'], playstyle: 'burst damage, invisibility, gap close', tags: ['Shadow', 'Burst'] },
  flamecharm: { name: 'Flamecharm', wikiPage: 'Flamecharm', attrKey: 'flame', minReq: 75, synergyOaths: ['arcwarder', 'contractor'], synergyWeapons: ['medium', 'heavy'], playstyle: 'sustained damage, burn, pressure', tags: ['Fire', 'Burn'] },
  frostdraw: { name: 'Frostdraw', wikiPage: 'Frostdraw', attrKey: 'frost', minReq: 75, synergyOaths: ['blindseer', 'oathless'], synergyWeapons: ['medium'], playstyle: 'crowd control, slow, frostbite', tags: ['Ice', 'Control'] },
  galebreathe: { name: 'Galebreathe', wikiPage: 'Galebreathe', attrKey: 'gale', minReq: 75, synergyOaths: ['linkstrider', 'oathless'], synergyWeapons: ['medium', 'light'], playstyle: 'mobility, poke, airborne combos', tags: ['Wind', 'Mobility'] },
  thundercall: { name: 'Thundercall', wikiPage: 'Thundercall', attrKey: 'thunder', minReq: 75, synergyOaths: ['contractor', 'blindseer'], synergyWeapons: ['light', 'medium'], playstyle: 'electric burst, chain lightning, stun', tags: ['Thunder', 'Stun'] },
  ironsing: { name: 'Ironsing', wikiPage: 'Ironsing', attrKey: 'iron', minReq: 75, synergyOaths: ['arcwarder', 'contractor'], synergyWeapons: ['heavy'], playstyle: 'heavy damage, iron manipulation, zoning', tags: ['Iron', 'Heavy'] },
};

const OATHS = {
  visionshaper: { name: 'Visionshaper', wikiPage: 'Visionshaper', attrRequirements: { will: 40 }, bonuses: { will: 15, cha: 10, agi: 8 }, notes: 'Melhor com Shadow. Illusory Realm é meta no PvP.' },
  linkstrider: { name: 'Linkstrider', wikiPage: 'Linkstrider', attrRequirements: { agi: 40 }, bonuses: { agi: 20, will: 10 }, notes: 'Alto AGI. Forte em PvP burst-reset.' },
  arcwarder: { name: 'Arcwarder', wikiPage: 'Arcwarder', attrRequirements: { fort: 40 }, bonuses: { fort: 20, will: 10 }, notes: 'Bom para PvE. Pode combinar com Flamecharm.' },
  blindseer: { name: 'Blindseer', wikiPage: 'Blindseer', attrRequirements: { will: 40 }, bonuses: { will: 20, fort: 10, int: 8 }, notes: 'Complementa Frostdraw e Shadow.' },
  contractor: { name: 'Contractor', wikiPage: 'Contractor', attrRequirements: { cha: 40 }, bonuses: { cha: 20, int: 10, will: 8 }, notes: 'Escalona CHA. Bom com Flamecharm e Thundercall.' },
  oathless: { name: 'Oathless', wikiPage: 'Oathless', attrRequirements: {}, bonuses: { str: 8, fort: 8, agi: 5 }, notes: 'Mais flexível. Permite qualquer distribuição.' },
};

const WEAPONS = {
  medium: { name: 'Medium', attrKey: 'med', base: 75, bonusAgi: 8 },
  heavy: { name: 'Heavy', attrKey: 'hvy', base: 75, bonusFort: 12, bonusStr: 10 },
  light: { name: 'Light', attrKey: 'lht', base: 75, bonusAgi: 18 },
};

const META_PRESETS = [
  { name: 'Shadow Medium Visionshaper', element: 'shadow', oath: 'visionshaper', weapon: 'medium', tags: ['Shadow', 'Medium', 'Visionshaper', 'PvP', 'Meta'], postShrine: { str: 15, fort: 40, agi: 40, int: 15, will: 40, cha: 20, med: 75, hvy: 0, lht: 0, shadow: 80, flame: 0, frost: 0, gale: 0, thunder: 0, iron: 0 }, shrineInvestment: ['shadow', 'med', 'will', 'agi'], notes: 'Build PvP de topo. Shadow 80 + MED 75 + WILL 40 para Visionshaper.' },
  { name: 'Flamecharm Heavy Arcwarder', element: 'flamecharm', oath: 'arcwarder', weapon: 'heavy', tags: ['Flamecharm', 'Heavy', 'Arcwarder', 'PvE', 'Tank'], postShrine: { str: 40, fort: 60, agi: 15, int: 20, will: 25, cha: 15, med: 0, hvy: 75, lht: 0, shadow: 0, flame: 80, frost: 0, gale: 0, thunder: 0, iron: 0 }, shrineInvestment: ['flame', 'hvy', 'fort', 'str'], notes: 'Tank PvE. FORT 60 + HVY 75 + Flame 80.' },
  { name: 'Frostdraw Medium Blindseer', element: 'frostdraw', oath: 'blindseer', weapon: 'medium', tags: ['Frostdraw', 'Medium', 'Blindseer', 'Control', 'Meta'], postShrine: { str: 15, fort: 35, agi: 35, int: 25, will: 45, cha: 10, med: 75, hvy: 0, lht: 0, shadow: 0, flame: 0, frost: 80, gale: 0, thunder: 0, iron: 0 }, shrineInvestment: ['frost', 'med', 'will', 'fort'], notes: 'CC + Sustain. Frostdraw para CC, Blindseer procs passivos.' },
  { name: 'Thundercall Light Contractor', element: 'thundercall', oath: 'contractor', weapon: 'light', tags: ['Thundercall', 'Light', 'Contractor', 'PvP', 'Speed'], postShrine: { str: 10, fort: 25, agi: 60, int: 20, will: 20, cha: 40, med: 0, hvy: 0, lht: 75, shadow: 0, flame: 0, frost: 0, gale: 0, thunder: 80, iron: 0 }, shrineInvestment: ['thunder', 'lht', 'agi', 'cha'], notes: 'Speed build. AGI 60 + LHT 75 + Thunder 80.' },
  { name: 'Galebreathe Light Linkstrider', element: 'galebreathe', oath: 'linkstrider', weapon: 'light', tags: ['Galebreathe', 'Light', 'Linkstrider', 'PvP', 'Mobility'], postShrine: { str: 10, fort: 20, agi: 70, int: 15, will: 20, cha: 15, med: 0, hvy: 0, lht: 75, shadow: 0, flame: 0, frost: 0, gale: 80, thunder: 0, iron: 0 }, shrineInvestment: ['gale', 'lht', 'agi'], notes: 'Máxima mobilidade. AGI 70 + Gale 80 + LHT 75.' },
  { name: 'Ironsing Heavy Oathless', element: 'ironsing', oath: 'oathless', weapon: 'heavy', tags: ['Ironsing', 'Heavy', 'Oathless', 'Damage', 'Zoning'], postShrine: { str: 50, fort: 50, agi: 15, int: 20, will: 15, cha: 10, med: 0, hvy: 75, lht: 0, shadow: 0, flame: 0, frost: 0, gale: 0, thunder: 0, iron: 80 }, shrineInvestment: ['iron', 'hvy', 'str', 'fort'], notes: 'Dano puro. STR 50 + FORT 50 + Iron 80 + HVY 75.' },
];

function normalize(str) {
  return (str || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

function detectElement(text) {
  const n = normalize(text);
  const aliases = {
    shadow: ['shadow', 'sombra', 'dark'],
    flamecharm: ['flamecharm', 'flame', 'fogo', 'fire'],
    frostdraw: ['frostdraw', 'frost', 'gelo', 'ice'],
    galebreathe: ['galebreathe', 'gale', 'vento', 'wind'],
    thundercall: ['thundercall', 'thunder', 'trovao', 'lightning', 'raio'],
    ironsing: ['ironsing', 'iron', 'ferro', 'metal'],
  };
  for (const [key, words] of Object.entries(aliases)) if (words.some(w => n.includes(w))) return key;
  return null;
}

function detectOath(text) {
  const n = normalize(text);
  const aliases = {
    visionshaper: ['visionshaper', 'vision', 'visao'],
    linkstrider: ['linkstrider', 'link'],
    arcwarder: ['arcwarder', 'arc'],
    blindseer: ['blindseer', 'blind'],
    contractor: ['contractor'],
    oathless: ['oathless', 'sem oath'],
  };
  for (const [key, words] of Object.entries(aliases)) if (words.some(w => n.includes(w))) return key;
  return null;
}

function detectWeapon(text) {
  const n = normalize(text);
  if (n.includes('heavy') || n.includes('pesado') || n.includes('hvy')) return 'heavy';
  if (n.includes('light') || n.includes('leve') || n.includes('lht')) return 'light';
  if (n.includes('medium') || n.includes('medio') || n.includes('med')) return 'medium';
  return null;
}

function detectPlaystyle(text) {
  const n = normalize(text);
  const playstyles = [];
  if (n.includes('pvp')) playstyles.push('pvp');
  if (n.includes('pve')) playstyles.push('pve');
  if (n.includes('support') || n.includes('suporte')) playstyles.push('support');
  if (n.includes('tank')) playstyles.push('tank');
  if (n.includes('burst')) playstyles.push('burst');
  if (n.includes('speed') || n.includes('rapido') || n.includes('fast')) playstyles.push('speed');
  return playstyles;
}

function detectAttrHints(text) {
  const n = normalize(text);
  const hints = {};
  const patterns = [
    { words: ['str', 'strength', 'forca'], key: 'str' },
    { words: ['fort', 'fortitude', 'vida'], key: 'fort' },
    { words: ['agi', 'agility', 'agilidade'], key: 'agi' },
    { words: ['int', 'intelligence', 'inteligencia'], key: 'int' },
    { words: ['will', 'willpower', 'vontade'], key: 'will' },
    { words: ['cha', 'charisma', 'carisma'], key: 'cha' },
  ];
  for (const { words, key } of patterns) if (words.some(w => n.includes(w))) hints[key] = true;
  return hints;
}

function findClosestPreset(element, oath, weapon) {
  return META_PRESETS.find(p => p.element === element && p.oath === oath && p.weapon === weapon)
    || META_PRESETS.find(p => p.element === element && p.weapon === weapon)
    || META_PRESETS.find(p => p.element === element && p.oath === oath)
    || META_PRESETS.find(p => p.element === element)
    || META_PRESETS[0];
}

function computeStats(preset, playstyles, attrHints) {
  const post = { ...preset.postShrine };
  if (playstyles.includes('pvp')) { post.agi = Math.min(100, post.agi + 10); post.fort = Math.min(100, post.fort + 5); }
  if (playstyles.includes('pve') || playstyles.includes('tank')) { post.fort = Math.min(100, post.fort + 15); post.str = Math.min(100, post.str + 10); }
  if (playstyles.includes('support')) { post.cha = Math.min(100, post.cha + 15); post.will = Math.min(100, post.will + 10); }
  if (playstyles.includes('speed')) post.agi = Math.min(100, post.agi + 15);
  if (playstyles.includes('burst')) {
    const elemKey = Object.keys(post).find(k => post[k] >= 75 && ['shadow','flame','frost','gale','thunder','iron'].includes(k));
    if (elemKey) post[elemKey] = Math.min(100, post[elemKey] + 5);
  }
  Object.keys(attrHints).forEach(k => { if (post[k] !== undefined) post[k] = Math.min(100, post[k] + 8); });
  return post;
}

function computePreShrine(post, shrineInvestment) {
  const pre = {};
  Object.entries(post).forEach(([k, v]) => {
    if (shrineInvestment.includes(k)) {
      const boost = v >= 80 ? 20 : v >= 60 ? 15 : v >= 40 ? 10 : v > 0 ? 5 : 0;
      pre[k] = Math.min(100, v + boost);
    } else pre[k] = v;
  });
  return pre;
}

async function fetchWikiPage(slug) {
  try {
    const res = await fetch(`https://deepwoken.fandom.com/wiki/${encodeURIComponent(slug)}`);
    const html = await res.text();
    const $ = cheerio.load(html);
    const title = $('h1.page-header__title').text().trim() || slug;
    const content = $('.mw-parser-output p').slice(0, 4).map((_, el) => $(el).text().trim()).get().filter(Boolean).join(' ');
    return { title, content };
  } catch (e) {
    return { title: slug, content: 'Não foi possível buscar a wiki agora.' };
  }
}

function extractVideoId(url) {
  const match = (url || '').match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : null;
}

async function fetchVideoMeta(videoUrl) {
  const videoId = extractVideoId(videoUrl);
  if (!videoId) return null;
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
    const res = await fetch(oembedUrl);
    const data = await res.json();
    return { videoId, title: data.title, author: data.author_name, thumbnail: data.thumbnail_url, hints: `${data.title || ''} ${data.author_name || ''}` };
  } catch {
    return null;
  }
}

async function buildFromInput(promptText, videoUrl='') {
  const videoMeta = videoUrl ? await fetchVideoMeta(videoUrl) : null;
  const combined = `${promptText} ${videoMeta?.hints || ''}`;
  const element = detectElement(combined) || 'shadow';
  const oath = detectOath(combined) || 'visionshaper';
  const weapon = detectWeapon(combined) || 'medium';
  const playstyles = detectPlaystyle(combined);
  const attrHints = detectAttrHints(combined);
  const preset = findClosestPreset(element, oath, weapon);
  const postShrine = computeStats(preset, playstyles, attrHints);
  const preShrine = computePreShrine(postShrine, preset.shrineInvestment);
  const wikiElement = await fetchWikiPage(ELEMENTS[element]?.wikiPage || element);
  const wikiOath = await fetchWikiPage(OATHS[oath]?.wikiPage || oath);
  return { preset: preset.name, element, oath, weapon, playstyles, attrHints, preShrine, postShrine, shrineInvestment: preset.shrineInvestment, notes: preset.notes, tags: preset.tags, videoMeta, wiki: { element: wikiElement, oath: wikiOath } };
}

const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Deepwoken Meta Builder</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    :root { --bg:#0d1117; --surface:#161b22; --surface-2:#1e2937; --border:#30404d; --text:#e6edf3; --muted:#8b949e; --faint:#505a64; --primary:#6196ff; --primary-h:#82afff; --err:#f85149; --radius:10px; --radius-lg:16px; --font:'Inter',system-ui,sans-serif; }
    *{box-sizing:border-box;margin:0;padding:0} body{font-family:var(--font);background:var(--bg);color:var(--text);min-height:100vh;line-height:1.55;background-image:radial-gradient(ellipse at 80% 10%, rgba(97,150,255,.09), transparent 35%),radial-gradient(ellipse at 10% 85%, rgba(110,57,214,.08), transparent 40%)}
    header{display:flex;align-items:center;gap:14px;padding:20px 28px;border-bottom:1px solid var(--border)} .logo-icon{width:44px;height:44px;border-radius:12px;background:linear-gradient(135deg, rgba(97,150,255,.25), rgba(97,150,255,.06));border:1px solid rgba(97,150,255,.3);display:grid;place-items:center;flex-shrink:0} header h1{font-size:1.2rem;font-weight:800;letter-spacing:-.03em} header p{font-size:.82rem;color:var(--muted)}
    .app{display:grid;grid-template-columns:310px 1fr;gap:20px;padding:24px 28px;max-width:1280px;margin:0 auto} .card{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius-lg);padding:20px} .sidebar{position:sticky;top:20px;height:fit-content;display:flex;flex-direction:column;gap:20px} .section-title{font-size:.7rem;text-transform:uppercase;letter-spacing:.12em;color:var(--faint);margin-bottom:10px} .field{display:grid;gap:6px}.field label{font-size:.82rem;color:var(--muted)}
    input[type="text"],input[type="url"],textarea{width:100%;background:var(--surface-2);border:1px solid var(--border);color:var(--text);padding:10px 12px;border-radius:var(--radius);outline:none;font-family:inherit;font-size:.88rem} textarea{min-height:110px;resize:vertical}.chips{display:flex;flex-wrap:wrap;gap:7px}.chip{padding:6px 12px;border-radius:999px;font-size:.78rem;font-weight:500;background:var(--surface-2);border:1px solid var(--border);color:var(--muted);cursor:pointer;transition:all .15s}.chip:hover{border-color:var(--primary);color:var(--text)}.chip.active{background:rgba(97,150,255,.15);border-color:rgba(97,150,255,.45);color:#c9d8ff}
    .btn{width:100%;padding:11px;border-radius:var(--radius);font-weight:700;font-size:.9rem;border:none;cursor:pointer;transition:all .18s}.btn-primary{background:var(--primary);color:#fff}.btn-primary:hover{background:var(--primary-h)}.btn-secondary{background:var(--surface-2);border:1px solid var(--border);color:var(--text)}
    .main{display:flex;flex-direction:column;gap:20px}.hero-card h2{font-size:1.45rem;font-weight:800;letter-spacing:-.04em;line-height:1.1}.hero-card p{color:var(--muted);font-size:.88rem;margin-top:8px;max-width:65ch}.metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:16px}.metric{padding:14px;background:rgba(255,255,255,.02);border:1px solid var(--border);border-radius:10px}.metric span{font-size:.68rem;text-transform:uppercase;letter-spacing:.1em;color:var(--faint)}.metric strong{display:block;font-size:1rem;margin-top:4px}
    .workspace{display:grid;grid-template-columns:1.1fr .9fr;gap:20px}.card h3{font-size:1rem;font-weight:700;margin-bottom:14px}.attr-grid{display:grid;gap:12px}.attr-row{display:grid;grid-template-columns:72px 1fr 50px;gap:10px;align-items:center}.attr-label{font-size:.78rem;font-weight:600;color:var(--muted)} .range{width:100%;appearance:none;height:7px;border-radius:999px;background:#1e2937;outline:none;cursor:pointer}.range::-webkit-slider-thumb{appearance:none;width:17px;height:17px;border-radius:50%;background:var(--primary);border:2px solid #d0e0ff}.val{text-align:center;padding:5px 6px;background:var(--surface-2);border:1px solid var(--border);border-radius:999px;font-size:.82rem;font-variant-numeric:tabular-nums}
    .split-2{display:grid;grid-template-columns:1fr 1fr;gap:12px}.subcard{padding:14px;background:var(--surface-2);border:1px solid var(--border);border-radius:10px}.subcard h4{font-size:.85rem;margin-bottom:10px;color:var(--muted)}.stat-list{display:grid;gap:6px}.stat-row{display:flex;justify-content:space-between;font-size:.82rem;color:var(--muted)}.stat-row b{color:var(--text)}.tags{display:flex;flex-wrap:wrap;gap:7px;margin-top:14px}.tag{padding:4px 10px;border-radius:999px;font-size:.72rem;background:rgba(97,150,255,.12);color:#bdd4ff;border:1px solid rgba(97,150,255,.25)}.output{margin-top:14px;padding:16px;border-radius:10px;background:linear-gradient(135deg, rgba(97,150,255,.07), rgba(97,150,255,.02));border:1px solid rgba(97,150,255,.2);color:#cfe0ff;font-size:.85rem;line-height:1.65}.output p + p{margin-top:8px}.shrine-badge{display:inline-flex;align-items:center;gap:5px;font-size:.72rem;padding:3px 9px;border-radius:999px;background:rgba(63,185,80,.12);color:#7ee89a;border:1px solid rgba(63,185,80,.22);margin-bottom:8px}
    .presets-list{display:grid;gap:10px}.preset-item{padding:14px;background:var(--surface-2);border:1px solid var(--border);border-radius:10px;cursor:pointer;transition:border-color .15s}.preset-item:hover{border-color:rgba(97,150,255,.4)}.preset-item h4{font-size:.88rem;font-weight:700}.preset-item p{font-size:.78rem;color:var(--muted);margin-top:4px}.error-msg{color:var(--err);font-size:.82rem;padding:10px;background:rgba(248,81,73,.08);border:1px solid rgba(248,81,73,.2);border-radius:8px;margin-top:10px}.wiki-link{color:var(--primary);font-size:.78rem;text-decoration:none}.wiki-link:hover{text-decoration:underline}
    table{width:100%;border-collapse:collapse} th,td{padding:9px 10px;border-bottom:1px solid var(--border);font-size:.8rem;text-align:left} th{color:var(--faint);text-transform:uppercase;letter-spacing:.08em;font-size:.7rem}
    @media (max-width:1100px){.app,.workspace{grid-template-columns:1fr}.sidebar{position:static}} @media (max-width:640px){.metrics,.split-2{grid-template-columns:1fr}.attr-row{grid-template-columns:60px 1fr 44px}}
  </style>
</head>
<body>
  <header>
    <div class="logo-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2L4 7v10l8 5 8-5V7l-8-5Z"/><path d="M12 2v20"/><path d="M4 7l8 5 8-5"/></svg></div>
    <div><h1>Deepwoken Meta Builder</h1><p>Gerador de builds com pré shrine e pós shrine · Wiki integrada</p></div>
  </header>
  <div class="app">
    <aside class="sidebar">
      <div class="card"><div class="section-title">Pedido de build</div><div class="field" style="margin-bottom:10px"><label>Prompt</label><textarea id="prompt" placeholder="Ex: shadow medium visionshaper pvp, quero fort alto e agi boa"></textarea></div><div class="field"><label>Link do vídeo (YouTube)</label><input id="videoUrl" type="url" placeholder="https://youtube.com/watch?v=..." /></div></div>
      <div class="card"><div class="section-title">Elemento</div><div id="elementChips" class="chips"></div></div>
      <div class="card"><div class="section-title">Oath</div><div id="oathChips" class="chips"></div></div>
      <div class="card"><div class="section-title">Arma</div><div id="weaponChips" class="chips"></div></div>
      <button id="generateBtn" class="btn btn-primary">⚔ Gerar build meta</button>
      <button id="randomBtn" class="btn btn-secondary">🎲 Exemplo aleatório</button>
      <div id="errorMsg" class="error-msg" style="display:none"></div>
    </aside>
    <section class="main">
      <div class="card hero-card"><h2>Builds meta com pré e pós Shrine of Order.</h2><p>Descreva sua build em texto ou cole um link de vídeo. O sistema detecta elemento, oath, arma e playstyle, monta os atributos e separa os investimentos antes e depois do Shrine of Order.</p><div class="metrics"><div class="metric"><span>Entrada</span><strong>Prompt + Vídeo</strong></div><div class="metric"><span>Split</span><strong>Pré / Pós Shrine</strong></div><div class="metric"><span>Fonte</span><strong>Wiki + Meta DB</strong></div></div></div>
      <div class="workspace">
        <div class="card"><h3>Atributos</h3><div id="attrGrid" class="attr-grid"></div></div>
        <div class="card"><h3>Resultado</h3><div id="shrineKeys" class="tags" style="margin-bottom:10px"></div><div class="split-2"><div class="subcard"><h4>Pré Shrine</h4><div id="preStats" class="stat-list"></div></div><div class="subcard"><h4>Pós Shrine</h4><div id="postStats" class="stat-list"></div></div></div><div id="resultTags" class="tags"></div><div id="resultBox" class="output"></div></div>
      </div>
      <div class="card"><h3>Builds meta conhecidas</h3><div id="presetsList" class="presets-list"></div></div>
      <div class="card"><h3>Base de dados</h3><table><thead><tr><th>Categoria</th><th>Itens</th><th>Wiki</th></tr></thead><tbody><tr><td>Elementos</td><td>Shadow, Flamecharm, Frostdraw, Galebreathe, Thundercall, Ironsing</td><td><a class="wiki-link" href="https://deepwoken.fandom.com/wiki/Ether" target="_blank" rel="noopener noreferrer">Wiki ↗</a></td></tr><tr><td>Oaths</td><td>Visionshaper, Linkstrider, Arcwarder, Blindseer, Contractor, Oathless</td><td><a class="wiki-link" href="https://deepwoken.fandom.com/wiki/Oaths" target="_blank" rel="noopener noreferrer">Wiki ↗</a></td></tr><tr><td>Armas</td><td>Medium, Heavy, Light</td><td><a class="wiki-link" href="https://deepwoken.fandom.com/wiki/Weapons" target="_blank" rel="noopener noreferrer">Wiki ↗</a></td></tr><tr><td>Atributos</td><td>STR, FORT, AGI, INT, WILL, CHA + weapon/element stats</td><td><a class="wiki-link" href="https://deepwoken.fandom.com/wiki/Attributes" target="_blank" rel="noopener noreferrer">Wiki ↗</a></td></tr></tbody></table></div>
    </section>
  </div>
  <script>
    const API = '/api';
    const ATTRS_DISPLAY = [{key:'str',label:'STR'},{key:'fort',label:'FORT'},{key:'agi',label:'AGI'},{key:'int',label:'INT'},{key:'will',label:'WILL'},{key:'cha',label:'CHA'},{key:'med',label:'MED'},{key:'hvy',label:'HVY'},{key:'lht',label:'LHT'},{key:'shadow',label:'SHADOW'},{key:'flame',label:'FLAME'},{key:'frost',label:'FROST'},{key:'gale',label:'GALE'},{key:'thunder',label:'THUNDER'},{key:'iron',label:'IRON'}];
    const state = { element:'shadow', oath:'visionshaper', weapon:'medium', attrs:{} };
    function chips(containerId, items, type) { const c = document.getElementById(containerId); c.innerHTML = ''; items.forEach((item, i) => { const b = document.createElement('button'); b.className = 'chip' + (i === 0 ? ' active' : ''); b.textContent = item; b.onclick = () => { [...c.children].forEach(x => x.classList.remove('active')); b.classList.add('active'); state[type] = item.toLowerCase(); }; c.appendChild(b); }); }
    function renderAttrGrid(post = {}) { const grid = document.getElementById('attrGrid'); grid.innerHTML = ''; ATTRS_DISPLAY.forEach(a => { const val = post[a.key] || 0; state.attrs[a.key] = val; const row = document.createElement('div'); row.className = 'attr-row'; row.innerHTML = '<span class="attr-label">'+a.label+'</span><input class="range" type="range" min="0" max="100" value="'+val+'" id="range-'+a.key+'" /><span class="val" id="val-'+a.key+'">'+val+'</span>'; const input = row.querySelector('input'); input.addEventListener('input', e => { state.attrs[a.key] = +e.target.value; document.getElementById('val-'+a.key).textContent = e.target.value; }); grid.appendChild(row); }); }
    function renderStats(containerId, obj) { const el = document.getElementById(containerId); el.innerHTML = Object.entries(obj).filter(([,v]) => v > 0).sort((a,b) => b[1]-a[1]).map(([k,v]) => '<div class="stat-row"><span>'+k.toUpperCase()+'</span><b>'+v+'</b></div>').join('') || '<div class="stat-row"><span>—</span></div>'; }
    async function fetchPresets() { const data = await fetch(API + '/presets').then(r => r.json()); const list = document.getElementById('presetsList'); list.innerHTML = ''; data.forEach(p => { const d = document.createElement('div'); d.className = 'preset-item'; d.innerHTML = '<h4>'+p.name+'</h4><p>'+p.notes+'</p><div class="tags" style="margin-top:8px">'+p.tags.map(t=>'<span class="tag">'+t+'</span>').join('')+'</div>'; d.onclick = () => { document.getElementById('prompt').value = p.name.toLowerCase(); generate(); }; list.appendChild(d); }); }
    async function generate() { const btn = document.getElementById('generateBtn'); const errEl = document.getElementById('errorMsg'); const prompt = document.getElementById('prompt').value.trim(); const videoUrl = document.getElementById('videoUrl').value.trim(); errEl.style.display = 'none'; btn.disabled = true; btn.textContent = 'Gerando...'; try { const body = { prompt: prompt + ' ' + state.element + ' ' + state.weapon + ' ' + state.oath, videoUrl }; const res = await fetch(API + '/api/build', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body) }); const data = await res.json(); if (data.error) throw new Error(data.error); renderAttrGrid(data.postShrine); renderStats('preStats', data.preShrine); renderStats('postStats', data.postShrine); document.getElementById('shrineKeys').innerHTML = '<span class="shrine-badge">🔮 Shrine investment: ' + data.shrineInvestment.join(', ').toUpperCase() + '</span>'; document.getElementById('resultTags').innerHTML = (data.tags || []).map(t => '<span class="tag">'+t+'</span>').join(''); document.getElementById('resultBox').innerHTML = '<p><b>'+data.preset+'</b></p><p>'+data.notes+'</p>' + (data.wiki?.element?.content ? '<p><b>Wiki — '+data.wiki.element.title+':</b> '+data.wiki.element.content.slice(0,220)+'...</p>' : '') + (data.wiki?.oath?.content ? '<p><b>Wiki — '+data.wiki.oath.title+':</b> '+data.wiki.oath.content.slice(0,160)+'...</p>' : '') + (data.playstyles?.length ? '<p>Playstyles detectados: <b>'+data.playstyles.join(', ')+'</b></p>' : '') + (data.videoMeta?.title ? '<p><b>Vídeo:</b> '+data.videoMeta.title+' — '+data.videoMeta.author+'</p>' : ''); } catch(e) { errEl.textContent = '⚠ ' + (e.message || 'Erro ao conectar ao servidor.'); errEl.style.display = 'block'; } finally { btn.disabled = false; btn.textContent = '⚔ Gerar build meta'; } }
    const samples = ['shadow medium visionshaper pvp','flamecharm heavy arcwarder pve tank','frost medium blindseer support','thundercall light contractor speed pvp','galebreathe light linkstrider pvp burst'];
    document.getElementById('randomBtn').onclick = () => { document.getElementById('prompt').value = samples[Math.floor(Math.random() * samples.length)]; generate(); };
    document.getElementById('generateBtn').onclick = generate;
    chips('elementChips', ['Shadow','Flamecharm','Frostdraw','Galebreathe','Thundercall','Ironsing'], 'element');
    chips('oathChips', ['Visionshaper','Linkstrider','Arcwarder','Blindseer','Contractor','Oathless'], 'oath');
    chips('weaponChips', ['Medium','Heavy','Light'], 'weapon');
    renderAttrGrid(); fetchPresets(); generate();
  </script>
</body>
</html>`;

app.get('/', (req, res) => res.send(html));
app.get('/api/presets', (req, res) => res.json(META_PRESETS.map(p => ({ name: p.name, element: p.element, oath: p.oath, weapon: p.weapon, tags: p.tags, notes: p.notes }))));
app.get('/api/db', (req, res) => res.json({ elements: ELEMENTS, oaths: OATHS, weapons: WEAPONS }));
app.post('/api/build', async (req, res) => {
  try {
    const { prompt = '', videoUrl = '' } = req.body || {};
    const result = await buildFromInput(prompt, videoUrl);
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: 'Erro ao gerar build: ' + e.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Deepwoken Meta Builder rodando em http://localhost:${PORT}`));
