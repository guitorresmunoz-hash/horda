'use strict';
// =====================================================================
//  HORDA - jogo de sobrevivência em arena (estilo "survivor-like")
// =====================================================================

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, ESC = 1; // ESC = zoom do mundo

function redimensionar() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = W * DPR; cv.height = H * DPR;
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
  ESC = Math.max(0.75, Math.min(1.3, Math.min(W, H) / 430));
}
window.addEventListener('resize', redimensionar);
redimensionar();

const $ = (id) => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const escolher = (arr) => arr[(Math.random() * arr.length) | 0];
const dist2 = (a, b) => { const dx = a.x - b.x, dy = a.y - b.y; return dx * dx + dy * dy; };

// ---------------------------------------------------------------------
//  Salvamento e ranks
// ---------------------------------------------------------------------
const CHAVE = 'horda_save_v1';
const RANKS = [
  { n: 'Bronze',   pts: 0,      c: '#cd7f32' },
  { n: 'Prata',    pts: 8000,   c: '#cbd5e1' },
  { n: 'Ouro',     pts: 25000,  c: '#fbbf24' },
  { n: 'Platina',  pts: 60000,  c: '#5eead4' },
  { n: 'Diamante', pts: 130000, c: '#60a5fa' },
  { n: 'Mestre',   pts: 260000, c: '#c084fc' },
  { n: 'Lenda',    pts: 500000, c: '#f87171' },
];

function carregar() {
  try {
    const s = JSON.parse(localStorage.getItem(CHAVE));
    if (s && typeof s.pontos === 'number') return s;
  } catch (e) { /* sem save */ }
  return { nome: '', pontos: 0, partidas: [], melhor: 0 };
}
let save = carregar();
function gravar() { try { localStorage.setItem(CHAVE, JSON.stringify(save)); } catch (e) { /* ignora */ } }

function rankDe(pts) {
  let i = 0;
  while (i + 1 < RANKS.length && pts >= RANKS[i + 1].pts) i++;
  return i;
}
function htmlRank(pts) {
  const i = rankDe(pts), r = RANKS[i], prox = RANKS[i + 1];
  const pct = prox ? ((pts - r.pts) / (prox.pts - r.pts)) * 100 : 100;
  return `<div class="peq">${save.nome ? save.nome + ' · ' : ''}Rank atual</div>
    <div class="nome" style="color:${r.c}">${r.n}</div>
    <div class="barra"><div style="width:${pct.toFixed(1)}%"></div></div>
    <div class="peq">${pts.toLocaleString('pt-BR')} pts${prox ? ' · faltam ' + (prox.pts - pts).toLocaleString('pt-BR') + ' para ' + prox.n : ' · rank máximo!'}</div>`;
}

// ---------------------------------------------------------------------
//  Armas e itens passivos
// ---------------------------------------------------------------------
const ARMAS = {
  varinha: { nome: 'Varinha Arcana', ic: '✨', max: 6, desc: 'Dispara no inimigo mais próximo.' },
  aura:    { nome: 'Aura Sagrada',   ic: '🔆', max: 6, desc: 'Fere quem chega perto.' },
  machado: { nome: 'Machado',        ic: '🪓', max: 6, desc: 'Arremessado em arco, atravessa tudo.' },
  orbes:   { nome: 'Orbes Guardiãs', ic: '🔮', max: 6, desc: 'Orbes giram ao seu redor.' },
  raio:    { nome: 'Raio',           ic: '⚡', max: 6, desc: 'Atinge inimigos aleatórios.' },
};
const PASSIVOS = {
  botas:   { nome: 'Botas Leves',   ic: '👢', max: 5, desc: '+10% velocidade' },
  coracao: { nome: 'Coração Forte', ic: '❤️', max: 5, desc: '+20 vida máxima' },
  regen:   { nome: 'Regeneração',   ic: '🌿', max: 5, desc: '+0,4 vida por segundo' },
  forca:   { nome: 'Força',         ic: '💪', max: 5, desc: '+12% dano' },
  tomo:    { nome: 'Tomo Veloz',    ic: '📘', max: 5, desc: '-8% recarga das armas' },
  vela:    { nome: 'Vela Ampla',    ic: '🕯️', max: 5, desc: '+12% área' },
  ima:     { nome: 'Ímã',           ic: '🧲', max: 5, desc: '+40% alcance de coleta' },
};

// Atributos das armas por nível (lv começa em 1)
function statVarinha(lv) { return { dano: 15 + lv * 5, cd: 0.8 - lv * 0.06, qtd: 1 + Math.floor(lv / 2), perf: 1 + Math.floor(lv / 3), vel: 420 }; }
function statAura(lv)    { return { dano: 4 + lv * 2.5, raio: 48 + lv * 9, tick: 0.45 }; }
function statMachado(lv) { return { dano: 22 + lv * 8, cd: 2.2 - lv * 0.15, qtd: Math.ceil(lv / 2) }; }
function statOrbes(lv)   { return { dano: 9 + lv * 3, qtd: Math.min(6, 1 + lv), raio: 72, vel: 2.6 + lv * 0.25 }; }
function statRaio(lv)    { return { dano: 28 + lv * 10, cd: 3.0 - lv * 0.2, qtd: 1 + lv }; }

// ---------------------------------------------------------------------
//  Inimigos
// ---------------------------------------------------------------------
const TIPOS = {
  morcego:     { hp: 5,    vel: 98,  r: 9,  dano: 5,  xp: 1,  cor: '#8b5cf6', min: 0 },
  zumbi:       { hp: 10,   vel: 52,  r: 12, dano: 8,  xp: 1,  cor: '#4ade80', min: 0 },
  esqueleto:   { hp: 24,   vel: 68,  r: 12, dano: 10, xp: 2,  cor: '#e5e7eb', min: 60 },
  fantasma:    { hp: 40,   vel: 108, r: 11, dano: 12, xp: 3,  cor: '#93c5fd', min: 120 },
  brutamontes: { hp: 110,  vel: 42,  r: 20, dano: 18, xp: 6,  cor: '#f97316', min: 180 },
  chefe:       { hp: 1200, vel: 58,  r: 34, dano: 28, xp: 40, cor: '#ef4444', min: 1e9, chefe: true },
};

// ---------------------------------------------------------------------
//  Estado da partida
// ---------------------------------------------------------------------
let estado = 'menu';
let J, inimigos, tiros, gemas, textos, efeitos, itensChao;
let tempo, abates, abatesChefe, proxChefe, proxCerco, acumSpawn;
let cam = { x: 0, y: 0 };

function novaPartida() {
  J = {
    x: 0, y: 0, r: 13, hp: 100, hpMax: 100, vel: 150, regen: 0, ima: 90,
    mDano: 1, mCd: 1, mArea: 1, xp: 0, nv: 1, prox: xpPara(1), inv: 0, dir: 1, anda: 0,
    armas: { varinha: { lv: 1, t: 0 } }, passivos: {},
  };
  inimigos = []; tiros = []; gemas = []; textos = []; efeitos = []; itensChao = [];
  tempo = 0; abates = 0; abatesChefe = 0; proxChefe = 180; proxCerco = 60; acumSpawn = 0;
  cam.x = 0; cam.y = 0;
}
function xpPara(nv) { return Math.floor(4 + (nv - 1) * 4 + Math.pow(nv - 1, 1.4)); }

// ---------------------------------------------------------------------
//  Controles: joystick virtual + teclado
// ---------------------------------------------------------------------
const stick = { ativo: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
const teclas = {};
window.addEventListener('keydown', (e) => {
  teclas[e.key.toLowerCase()] = true;
  if ((e.key === 'Escape' || e.key === 'p') && estado === 'jogo') pausar();
});
window.addEventListener('keyup', (e) => { teclas[e.key.toLowerCase()] = false; });

function inicioToque(x, y, id) { stick.ativo = true; stick.id = id; stick.ox = x; stick.oy = y; stick.x = x; stick.y = y; }
cv.addEventListener('touchstart', (e) => {
  e.preventDefault();
  if (!stick.ativo) { const t = e.changedTouches[0]; inicioToque(t.clientX, t.clientY, t.identifier); }
}, { passive: false });
cv.addEventListener('touchmove', (e) => {
  e.preventDefault();
  for (const t of e.changedTouches) if (t.identifier === stick.id) { stick.x = t.clientX; stick.y = t.clientY; }
}, { passive: false });
const fimToque = (e) => { for (const t of e.changedTouches) if (t.identifier === stick.id) stick.ativo = false; };
cv.addEventListener('touchend', fimToque);
cv.addEventListener('touchcancel', fimToque);
cv.addEventListener('mousedown', (e) => inicioToque(e.clientX, e.clientY, 'm'));
window.addEventListener('mousemove', (e) => { if (stick.ativo && stick.id === 'm') { stick.x = e.clientX; stick.y = e.clientY; } });
window.addEventListener('mouseup', () => { if (stick.id === 'm') stick.ativo = false; });

function direcao() {
  let dx = 0, dy = 0;
  if (teclas['a'] || teclas['arrowleft']) dx -= 1;
  if (teclas['d'] || teclas['arrowright']) dx += 1;
  if (teclas['w'] || teclas['arrowup']) dy -= 1;
  if (teclas['s'] || teclas['arrowdown']) dy += 1;
  if (stick.ativo) {
    const sx = stick.x - stick.ox, sy = stick.y - stick.oy, d = Math.hypot(sx, sy);
    if (d > 6) { const f = Math.min(1, d / 50); dx = (sx / d) * f; dy = (sy / d) * f; }
  }
  const m = Math.hypot(dx, dy);
  if (m > 1) { dx /= m; dy /= m; }
  return { dx, dy };
}

// ---------------------------------------------------------------------
//  Grade espacial (colisões rápidas)
// ---------------------------------------------------------------------
const CEL = 64;
let grade = new Map();
function chave(cx, cy) { return (cx + 32768) * 65536 + (cy + 32768); }
function montarGrade() {
  grade = new Map();
  for (const e of inimigos) {
    const k = chave(Math.floor(e.x / CEL), Math.floor(e.y / CEL));
    let l = grade.get(k);
    if (!l) { l = []; grade.set(k, l); }
    l.push(e);
  }
}
function vizinhos(x, y, r, cb) {
  const x0 = Math.floor((x - r) / CEL), x1 = Math.floor((x + r) / CEL);
  const y0 = Math.floor((y - r) / CEL), y1 = Math.floor((y + r) / CEL);
  for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
    const l = grade.get(chave(cx, cy));
    if (l) for (const e of l) if (cb(e) === false) return;
  }
}

// ---------------------------------------------------------------------
//  Spawn de inimigos
// ---------------------------------------------------------------------
function criarInimigo(tipo, x, y) {
  const t = TIPOS[tipo];
  const f = 1 + tempo / 240; // inimigos ficam mais fortes com o tempo
  inimigos.push({ tipo, x, y, r: t.r, hp: t.hp * f, hpMax: t.hp * f, vel: t.vel * rnd(0.9, 1.1), dano: t.dano,
    xp: t.xp, cor: t.cor, chefe: !!t.chefe, kx: 0, ky: 0, flash: 0, hits: {}, fase: Math.random() * 6 });
}
function pontoFora() {
  const a = Math.random() * Math.PI * 2;
  const d = Math.hypot(W, H) / 2 / ESC + 40;
  return { x: J.x + Math.cos(a) * d, y: J.y + Math.sin(a) * d };
}
function spawnar(dt) {
  const disponiveis = Object.keys(TIPOS).filter((k) => tempo >= TIPOS[k].min);
  const taxa = Math.min(20, 0.8 + tempo / 30 + Math.pow(tempo / 90, 2));
  acumSpawn += taxa * dt;
  while (acumSpawn >= 1) {
    acumSpawn -= 1;
    if (inimigos.length >= 320) break;
    const p = pontoFora();
    // tipos mais novos aparecem com menos frequência
    const tipo = Math.random() < 0.65 ? disponiveis[disponiveis.length - 1 - Math.floor(Math.random() * Math.min(2, disponiveis.length))] : escolher(disponiveis);
    criarInimigo(tipo, p.x, p.y);
  }
  if (tempo >= proxCerco) { // cerco: anel de inimigos
    proxCerco += 60;
    const n = 24 + Math.floor(tempo / 20), d = Math.hypot(W, H) / 2 / ESC + 20;
    const tipo = disponiveis[Math.max(0, disponiveis.length - 2)];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      criarInimigo(tipo, J.x + Math.cos(a) * d, J.y + Math.sin(a) * d);
    }
    aviso('CERCO!', '#f87171');
  }
  if (tempo >= proxChefe) {
    proxChefe += 180;
    const p = pontoFora();
    criarInimigo('chefe', p.x, p.y);
    aviso('UM CHEFE SURGIU!', '#ef4444');
  }
}

let avisoTxt = '', avisoCor = '#fff', avisoT = 0;
function aviso(t, c) { avisoTxt = t; avisoCor = c; avisoT = 2.5; }

// ---------------------------------------------------------------------
//  Dano
// ---------------------------------------------------------------------
function ferir(e, dano, kx, ky) {
  if (e.hp <= 0) return;
  dano *= J.mDano;
  e.hp -= dano; e.flash = 0.1;
  if (!e.chefe) { e.kx += kx || 0; e.ky += ky || 0; }
  if (textos.length < 70) textos.push({ x: e.x + rnd(-6, 6), y: e.y - e.r, t: 0.6, txt: Math.round(dano) });
  if (e.hp <= 0) matar(e);
}
function matar(e) {
  abates++;
  if (e.chefe) {
    abatesChefe++;
    itensChao.push({ tipo: 'bau', x: e.x, y: e.y });
  }
  soltarGema(e.x, e.y, e.xp);
  if (Math.random() < 0.006) itensChao.push({ tipo: 'frango', x: e.x, y: e.y });
  if (Math.random() < 0.003) itensChao.push({ tipo: 'ima', x: e.x, y: e.y });
}
function soltarGema(x, y, v) {
  if (gemas.length > 450) { // junta gemas para não pesar
    const g = gemas[(Math.random() * gemas.length) | 0];
    g.v += v; return;
  }
  gemas.push({ x, y, v, puxada: false });
}

// ---------------------------------------------------------------------
//  Armas (atualização)
// ---------------------------------------------------------------------
function maisProximo(x, y, maxD) {
  let melhor = null, md = maxD * maxD;
  for (const e of inimigos) {
    if (e.hp <= 0) continue;
    const d = (e.x - x) ** 2 + (e.y - y) ** 2;
    if (d < md) { md = d; melhor = e; }
  }
  return melhor;
}

function atualizarArmas(dt) {
  for (const id in J.armas) {
    const a = J.armas[id];
    a.t -= dt;
    if (id === 'varinha') {
      const s = statVarinha(a.lv);
      if (a.t <= 0) {
        const alvo = maisProximo(J.x, J.y, 520);
        if (alvo) {
          a.t = s.cd * J.mCd;
          for (let i = 0; i < s.qtd; i++) {
            const ang = Math.atan2(alvo.y - J.y, alvo.x - J.x) + (i - (s.qtd - 1) / 2) * 0.16;
            tiros.push({ tipo: 'bolt', x: J.x, y: J.y, vx: Math.cos(ang) * s.vel, vy: Math.sin(ang) * s.vel,
              dano: s.dano, perf: s.perf, vida: 1.4, r: 6 * J.mArea, atingidos: new Set() });
          }
        }
      }
    } else if (id === 'machado') {
      const s = statMachado(a.lv);
      if (a.t <= 0) {
        a.t = s.cd * J.mCd;
        for (let i = 0; i < s.qtd; i++) {
          const lado = (i % 2 === 0 ? 1 : -1) * (J.dir || 1);
          tiros.push({ tipo: 'machado', x: J.x, y: J.y, vx: lado * rnd(70, 150), vy: rnd(-430, -360), g: 720,
            dano: s.dano, perf: 999, vida: 2.2, r: 12 * J.mArea, giro: 0, atingidos: new Set() });
        }
      }
    } else if (id === 'raio') {
      const s = statRaio(a.lv);
      if (a.t <= 0) {
        a.t = s.cd * J.mCd;
        const visiveis = inimigos.filter((e) => Math.abs(e.x - J.x) < W / 2 / ESC && Math.abs(e.y - J.y) < H / 2 / ESC);
        for (let i = 0; i < s.qtd && visiveis.length; i++) {
          const e = visiveis.splice((Math.random() * visiveis.length) | 0, 1)[0];
          efeitos.push({ tipo: 'raio', x: e.x, y: e.y, t: 0.25 });
          const rr = 30 * J.mArea;
          vizinhos(e.x, e.y, rr, (o) => { if (dist2(o, e) < rr * rr) ferir(o, s.dano); });
        }
      }
    } else if (id === 'aura') {
      const s = statAura(a.lv);
      if (a.t <= 0) {
        a.t = s.tick;
        const rr = s.raio * J.mArea;
        vizinhos(J.x, J.y, rr, (e) => {
          const d = Math.sqrt(dist2(e, J)) || 1;
          if (d < rr + e.r) ferir(e, s.dano, ((e.x - J.x) / d) * 40, ((e.y - J.y) / d) * 40);
        });
      }
    } else if (id === 'orbes') {
      const s = statOrbes(a.lv);
      a.ang = (a.ang || 0) + s.vel * dt;
      const rr = s.raio * J.mArea, ro = 10 * J.mArea;
      for (let i = 0; i < s.qtd; i++) {
        const an = a.ang + (i / s.qtd) * Math.PI * 2;
        const ox = J.x + Math.cos(an) * rr, oy = J.y + Math.sin(an) * rr;
        vizinhos(ox, oy, ro + 20, (e) => {
          const dx = e.x - ox, dy = e.y - oy;
          if (dx * dx + dy * dy < (ro + e.r) ** 2 && (e.hits.orbes || 0) <= tempo) {
            e.hits.orbes = tempo + 0.45;
            const d = Math.hypot(dx, dy) || 1;
            ferir(e, s.dano, (dx / d) * 70, (dy / d) * 70);
          }
        });
      }
    }
  }

  // projéteis
  for (const p of tiros) {
    p.vida -= dt;
    if (p.g) p.vy += p.g * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.giro !== undefined) p.giro += dt * 12;
    vizinhos(p.x, p.y, p.r + 20, (e) => {
      if (p.perf <= 0) return false;
      if (e.hp <= 0 || p.atingidos.has(e)) return;
      if (dist2(p, e) < (p.r + e.r) ** 2) {
        p.atingidos.add(e); p.perf--;
        const v = Math.hypot(p.vx, p.vy) || 1;
        ferir(e, p.dano, (p.vx / v) * 60, (p.vy / v) * 60);
      }
    });
    if (p.perf <= 0) p.vida = 0;
  }
  tiros = tiros.filter((p) => p.vida > 0);
}

// ---------------------------------------------------------------------
//  Atualização principal
// ---------------------------------------------------------------------
function atualizar(dt) {
  tempo += dt;
  const { dx, dy } = direcao();
  J.x += dx * J.vel * dt; J.y += dy * J.vel * dt;
  if (dx) J.dir = dx > 0 ? 1 : -1;
  J.anda = (dx || dy) ? J.anda + dt * 10 : 0;
  J.inv = Math.max(0, J.inv - dt);
  J.hp = Math.min(J.hpMax, J.hp + J.regen * dt);
  cam.x += (J.x - cam.x) * Math.min(1, dt * 10);
  cam.y += (J.y - cam.y) * Math.min(1, dt * 10);

  spawnar(dt);
  montarGrade();

  // inimigos: perseguem, se afastam uns dos outros e causam dano por contato
  for (const e of inimigos) {
    const ax = J.x - e.x, ay = J.y - e.y, d = Math.hypot(ax, ay) || 1;
    let sx = 0, sy = 0;
    vizinhos(e.x, e.y, e.r * 2, (o) => {
      if (o === e) return;
      const ox = e.x - o.x, oy = e.y - o.y, dd = ox * ox + oy * oy, rr = e.r + o.r;
      if (dd < rr * rr && dd > 0.01) { const l = Math.sqrt(dd); sx += (ox / l) * (rr - l); sy += (oy / l) * (rr - l); }
    });
    e.x += (ax / d) * e.vel * dt + e.kx * dt + sx * 0.25;
    e.y += (ay / d) * e.vel * dt + e.ky * dt + sy * 0.25;
    e.kx *= 0.85; e.ky *= 0.85;
    e.flash = Math.max(0, e.flash - dt);
    e.fase += dt * 8;
    if (d < e.r + J.r && J.inv <= 0) {
      J.hp -= e.dano; J.inv = 0.5;
      if (J.hp <= 0) { fimDePartida(); return; }
    }
    // inimigos muito longe são reposicionados perto do jogador
    if (d > Math.hypot(W, H) / ESC * 1.2 && !e.chefe) { const p = pontoFora(); e.x = p.x; e.y = p.y; }
  }

  atualizarArmas(dt);
  inimigos = inimigos.filter((e) => e.hp > 0);

  // gemas de XP
  const imaR2 = (J.ima) ** 2;
  for (const g of gemas) {
    const d2 = dist2(g, J);
    if (g.puxada || d2 < imaR2) {
      g.puxada = true;
      const d = Math.sqrt(d2) || 1, v = 420;
      g.x += ((J.x - g.x) / d) * v * dt; g.y += ((J.y - g.y) / d) * v * dt;
      if (d < J.r + 6) { g.v2 = g.v; g.v = 0; ganharXp(g.v2); }
    }
  }
  gemas = gemas.filter((g) => g.v > 0);

  // itens no chão
  for (const it of itensChao) {
    if (dist2(it, J) < (J.r + 14) ** 2) {
      it.pego = true;
      if (it.tipo === 'frango') { J.hp = Math.min(J.hpMax, J.hp + 35); aviso('+35 vida', '#4ade80'); }
      if (it.tipo === 'ima') { gemas.forEach((g) => { g.puxada = true; }); aviso('Ímã!', '#60a5fa'); }
      if (it.tipo === 'bau') { baus++; }
    }
  }
  itensChao = itensChao.filter((i) => !i.pego);

  for (const t of textos) { t.t -= dt; t.y -= 30 * dt; }
  textos = textos.filter((t) => t.t > 0);
  for (const f of efeitos) f.t -= dt;
  efeitos = efeitos.filter((f) => f.t > 0);
  avisoT = Math.max(0, avisoT - dt);

  if (baus > 0 && estado === 'jogo') { baus--; abrirNivel(true); return; }
  if (niveisPendentes > 0 && estado === 'jogo') abrirNivel(false);
}

let niveisPendentes = 0, baus = 0;
function ganharXp(v) {
  J.xp += v;
  while (J.xp >= J.prox) { J.xp -= J.prox; J.nv++; J.prox = xpPara(J.nv); niveisPendentes++; }
}

// ---------------------------------------------------------------------
//  Tela de subir de nível
// ---------------------------------------------------------------------
function opcoesDisponiveis() {
  const ops = [];
  for (const id in ARMAS) {
    const lv = J.armas[id] ? J.armas[id].lv : 0;
    if (lv < ARMAS[id].max) ops.push({ cat: 'arma', id, lv });
  }
  for (const id in PASSIVOS) {
    const lv = J.passivos[id] || 0;
    if (lv < PASSIVOS[id].max) ops.push({ cat: 'pass', id, lv });
  }
  return ops;
}
function abrirNivel(eBau) {
  const ops = opcoesDisponiveis();
  // embaralha e escolhe 3 (ou 4 se for baú)
  for (let i = ops.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [ops[i], ops[j]] = [ops[j], ops[i]]; }
  const sel = ops.slice(0, eBau ? 4 : 3);
  if (!sel.length) sel.push({ cat: 'cura' }, { cat: 'pontos' });
  if (!eBau) niveisPendentes--;
  const box = $('opcoes');
  box.innerHTML = '';
  $('telaNivel').querySelector('h2').textContent = eBau ? 'Baú do chefe!' : 'Subiu de nível!';
  for (const o of sel) {
    const b = document.createElement('button');
    b.className = 'opcao';
    let ic, nome, desc, nv = '';
    if (o.cat === 'arma') {
      const a = ARMAS[o.id]; ic = a.ic; nome = a.nome;
      desc = o.lv === 0 ? a.desc : 'Mais forte: dano, quantidade ou velocidade.';
      nv = o.lv === 0 ? 'NOVA ARMA' : `Nível ${o.lv} → ${o.lv + 1}`;
    } else if (o.cat === 'pass') {
      const p = PASSIVOS[o.id]; ic = p.ic; nome = p.nome; desc = p.desc;
      nv = o.lv === 0 ? 'NOVO' : `Nível ${o.lv} → ${o.lv + 1}`;
    } else if (o.cat === 'cura') { ic = '🍗'; nome = 'Banquete'; desc = 'Recupera 50 de vida'; }
    else { ic = '💰'; nome = 'Tesouro'; desc = '+500 pontos'; }
    b.innerHTML = `<div class="ic">${ic}</div><div><div class="nv">${nv}</div><b>${nome}</b><span>${desc}</span></div>`;
    b.onclick = () => { aplicar(o); fecharNivel(); };
    box.appendChild(b);
  }
  estado = 'nivel';
  mostrar('telaNivel');
}
let bonusPontos = 0;
function aplicar(o) {
  if (o.cat === 'arma') {
    if (J.armas[o.id]) J.armas[o.id].lv++;
    else J.armas[o.id] = { lv: 1, t: 0 };
  } else if (o.cat === 'pass') {
    J.passivos[o.id] = (J.passivos[o.id] || 0) + 1;
    if (o.id === 'botas') J.vel *= 1.1;
    if (o.id === 'coracao') { J.hpMax += 20; J.hp += 20; }
    if (o.id === 'regen') J.regen += 0.4;
    if (o.id === 'forca') J.mDano += 0.12;
    if (o.id === 'tomo') J.mCd *= 0.92;
    if (o.id === 'vela') J.mArea += 0.12;
    if (o.id === 'ima') J.ima *= 1.4;
  } else if (o.cat === 'cura') J.hp = Math.min(J.hpMax, J.hp + 50);
  else bonusPontos += 500;
}
function fecharNivel() {
  esconderTelas();
  estado = 'jogo';
  if (baus > 0) { baus--; abrirNivel(true); } else if (niveisPendentes > 0) abrirNivel(false);
}

// ---------------------------------------------------------------------
//  Fim de partida e pontuação
// ---------------------------------------------------------------------
function calcularPontos() {
  return Math.floor(abates * 10 + tempo * 5 + J.nv * 40 + abatesChefe * 1500 + bonusPontos);
}
let ultimoResultado = null;
function fimDePartida(desistiu) {
  estado = 'fim';
  $('btnPausa').style.display = 'none';
  const pts = calcularPontos();
  const rankAntes = rankDe(save.pontos);
  save.pontos += pts;
  save.melhor = Math.max(save.melhor || 0, pts);
  save.partidas.push({ pts, tempo: Math.floor(tempo), abates, nv: J.nv, data: Date.now() });
  save.partidas.sort((a, b) => b.pts - a.pts);
  save.partidas = save.partidas.slice(0, 20);
  gravar();
  const rankDepois = rankDe(save.pontos);
  ultimoResultado = { pts, tempo, abates, nv: J.nv };
  $('fimTitulo').textContent = desistiu ? 'Partida encerrada' : 'Você caiu!';
  $('fimRankup').innerHTML = rankDepois > rankAntes
    ? `<div class="rankup" style="color:${RANKS[rankDepois].c}">RANK UP! ${RANKS[rankDepois].n}</div>` : '';
  $('fimStats').innerHTML = `
    <div><b>${fmtTempo(tempo)}</b>Tempo</div><div><b>${abates}</b>Abates</div>
    <div><b>${J.nv}</b>Nível</div><div><b>+${pts.toLocaleString('pt-BR')}</b>Pontos</div>`;
  $('fimRank').innerHTML = htmlRank(save.pontos);
  mostrar('telaFim');
}
function fmtTempo(t) { const s = Math.floor(t); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }

// ---------------------------------------------------------------------
//  Desenho
// ---------------------------------------------------------------------
function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }

function desenharInimigo(e) {
  ctx.save();
  ctx.translate(e.x, e.y);
  const bob = Math.sin(e.fase) * 1.5;
  ctx.fillStyle = 'rgba(0,0,0,.3)';
  ctx.beginPath(); ctx.ellipse(0, e.r * 0.9, e.r * 0.9, e.r * 0.35, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = e.flash > 0 ? '#ffffff' : e.cor;
  if (e.tipo === 'morcego') {
    const asa = Math.sin(e.fase * 2) * 6;
    ctx.beginPath(); ctx.moveTo(-4, bob); ctx.lineTo(-17, bob - 6 + asa); ctx.lineTo(-10, bob + 4); ctx.fill();
    ctx.beginPath(); ctx.moveTo(4, bob); ctx.lineTo(17, bob - 6 + asa); ctx.lineTo(10, bob + 4); ctx.fill();
  }
  if (e.tipo === 'fantasma') ctx.globalAlpha = 0.75;
  ctx.beginPath(); ctx.arc(0, bob, e.r, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  // olhos
  const lado = J.x > e.x ? 1 : -1;
  ctx.fillStyle = e.chefe || e.tipo === 'brutamontes' ? '#fde047' : '#111';
  const oy = bob - e.r * 0.2, ox = e.r * 0.35;
  ctx.fillRect(-ox + lado * 2 - 2, oy - 2, 4, 4); ctx.fillRect(ox + lado * 2 - 2, oy - 2, 4, 4);
  if (e.chefe) { // coroa
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath(); ctx.moveTo(-16, -e.r + 2); ctx.lineTo(-16, -e.r - 12); ctx.lineTo(-8, -e.r - 4); ctx.lineTo(0, -e.r - 14);
    ctx.lineTo(8, -e.r - 4); ctx.lineTo(16, -e.r - 12); ctx.lineTo(16, -e.r + 2); ctx.fill();
    ctx.fillStyle = '#000'; ctx.fillRect(-30, e.r + 8, 60, 5);
    ctx.fillStyle = '#ef4444'; ctx.fillRect(-30, e.r + 8, 60 * Math.max(0, e.hp / e.hpMax), 5);
  }
  ctx.restore();
}

function desenharJogador() {
  ctx.save();
  ctx.translate(J.x, J.y);
  if (J.inv > 0 && Math.floor(J.inv * 20) % 2) ctx.globalAlpha = 0.5;
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(0, 13, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
  const pulo = Math.abs(Math.sin(J.anda)) * 3;
  ctx.scale(J.dir, 1);
  ctx.fillStyle = '#1d4ed8'; // capa
  ctx.beginPath(); ctx.moveTo(-11, 10 - pulo); ctx.lineTo(0, -12 - pulo); ctx.lineTo(11, 10 - pulo); ctx.fill();
  ctx.fillStyle = '#fcd9b6'; // rosto
  ctx.beginPath(); ctx.arc(1, -6 - pulo, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1e3a8a'; // capuz
  ctx.beginPath(); ctx.arc(0, -8 - pulo, 8, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  ctx.fillStyle = '#111'; ctx.fillRect(3, -7 - pulo, 2, 2);
  ctx.restore();
  // barra de vida
  ctx.fillStyle = '#000'; ctx.fillRect(J.x - 16, J.y + 18, 32, 4);
  ctx.fillStyle = '#ef4444'; ctx.fillRect(J.x - 16, J.y + 18, 32 * Math.max(0, J.hp / J.hpMax), 4);
}

function desenhar() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#16241a'; ctx.fillRect(0, 0, W, H);
  ctx.save();
  // câmera: centraliza o jogador e aplica o zoom
  ctx.setTransform(DPR * ESC, 0, 0, DPR * ESC, DPR * (W / 2 - cam.x * ESC), DPR * (H / 2 - cam.y * ESC));
  desenharChaoMundo();

  // aura
  if (J.armas.aura) {
    const rr = statAura(J.armas.aura.lv).raio * J.mArea;
    const g = ctx.createRadialGradient(J.x, J.y, rr * 0.3, J.x, J.y, rr);
    g.addColorStop(0, 'rgba(253,224,71,0)'); g.addColorStop(1, 'rgba(253,224,71,.28)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(J.x, J.y, rr, 0, Math.PI * 2); ctx.fill();
  }

  // itens e gemas
  for (const it of itensChao) {
    ctx.font = '22px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(it.tipo === 'frango' ? '🍗' : it.tipo === 'ima' ? '🧲' : '🎁', it.x, it.y);
  }
  for (const g of gemas) {
    ctx.fillStyle = g.v >= 20 ? '#f43f5e' : g.v >= 5 ? '#22c55e' : '#38bdf8';
    const s = g.v >= 20 ? 7 : g.v >= 5 ? 6 : 4.5;
    ctx.beginPath(); ctx.moveTo(g.x, g.y - s); ctx.lineTo(g.x + s * 0.7, g.y); ctx.lineTo(g.x, g.y + s); ctx.lineTo(g.x - s * 0.7, g.y); ctx.fill();
  }

  // inimigos ordenados por altura (efeito de profundidade)
  inimigos.sort((a, b) => a.y - b.y);
  let jogadorDesenhado = false;
  for (const e of inimigos) {
    if (!jogadorDesenhado && e.y > J.y) { desenharJogador(); jogadorDesenhado = true; }
    if (Math.abs(e.x - cam.x) > W / 2 / ESC + 50 || Math.abs(e.y - cam.y) > H / 2 / ESC + 50) continue;
    desenharInimigo(e);
  }
  if (!jogadorDesenhado) desenharJogador();

  // orbes
  if (J.armas.orbes) {
    const a = J.armas.orbes, s = statOrbes(a.lv), rr = s.raio * J.mArea;
    for (let i = 0; i < s.qtd; i++) {
      const an = (a.ang || 0) + (i / s.qtd) * Math.PI * 2;
      const ox = J.x + Math.cos(an) * rr, oy = J.y + Math.sin(an) * rr;
      ctx.fillStyle = 'rgba(192,132,252,.35)'; ctx.beginPath(); ctx.arc(ox, oy, 15 * J.mArea, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e9d5ff'; ctx.beginPath(); ctx.arc(ox, oy, 8 * J.mArea, 0, Math.PI * 2); ctx.fill();
    }
  }

  // projéteis
  for (const p of tiros) {
    if (p.tipo === 'bolt') {
      ctx.fillStyle = 'rgba(147,197,253,.4)'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e0f2fe'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.giro); ctx.scale(J.mArea, J.mArea);
      ctx.fillStyle = '#78350f'; ctx.fillRect(-2, -12, 4, 24);
      ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.moveTo(2, -12); ctx.quadraticCurveTo(16, -6, 2, 2); ctx.fill();
      ctx.restore();
    }
  }

  // raios
  for (const f of efeitos) {
    ctx.strokeStyle = `rgba(254,240,138,${f.t * 4})`; ctx.lineWidth = 4;
    ctx.beginPath(); let x = f.x + rnd(-10, 10), y = f.y - 300; ctx.moveTo(x, y);
    while (y < f.y) { y += 40; x = f.x + rnd(-14, 14); ctx.lineTo(x, Math.min(y, f.y)); }
    ctx.stroke();
    ctx.fillStyle = `rgba(254,240,138,${f.t * 2})`; ctx.beginPath(); ctx.arc(f.x, f.y, 30 * J.mArea, 0, Math.PI * 2); ctx.fill();
  }

  // números de dano
  ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
  for (const t of textos) {
    ctx.globalAlpha = Math.min(1, t.t * 3);
    ctx.fillStyle = '#000'; ctx.fillText(t.txt, t.x + 1, t.y + 1);
    ctx.fillStyle = '#fff'; ctx.fillText(t.txt, t.x, t.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  desenharHUD();
}

function desenharChaoMundo() {
  const T = 80;
  const x0 = Math.floor((cam.x - W / 2 / ESC) / T) - 1, x1 = Math.floor((cam.x + W / 2 / ESC) / T) + 1;
  const y0 = Math.floor((cam.y - H / 2 / ESC) / T) - 1, y1 = Math.floor((cam.y + H / 2 / ESC) / T) + 1;
  for (let tx = x0; tx <= x1; tx++) for (let ty = y0; ty <= y1; ty++) {
    const h = hash(tx, ty);
    if ((tx + ty) & 1) { ctx.fillStyle = '#182a1e'; ctx.fillRect(tx * T, ty * T, T, T); }
    if (h < 0.2) {
      ctx.fillStyle = '#25432c';
      const gx = tx * T + hash(ty, tx) * 60 + 10, gy = ty * T + (h * 300) % 60 + 10;
      ctx.fillRect(gx, gy, 3, 8); ctx.fillRect(gx + 5, gy + 2, 3, 6); ctx.fillRect(gx - 5, gy + 3, 3, 5);
    } else if (h > 0.965) {
      ctx.fillStyle = '#334155';
      ctx.beginPath(); ctx.ellipse(tx * T + 40, ty * T + 40, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
    } else if (h > 0.94) {
      ctx.fillStyle = '#4b5563';
      ctx.fillRect(tx * T + 30, ty * T + 30, 16, 20);
      ctx.beginPath(); ctx.arc(tx * T + 38, ty * T + 30, 8, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#374151'; ctx.fillRect(tx * T + 36, ty * T + 30, 4, 12); ctx.fillRect(tx * T + 32, ty * T + 34, 12, 3);
    }
  }
}

function desenharHUD() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  // barra de XP
  ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, W, 26);
  ctx.fillStyle = '#2563eb'; ctx.fillRect(0, 0, W * (J.xp / J.prox), 26);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  ctx.fillText(`Nv ${J.nv}`, W - 10, 13);
  ctx.textAlign = 'left';
  ctx.fillText(`☠ ${abates}`, 10, 13);
  // tempo
  ctx.textAlign = 'center'; ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = '#000'; ctx.fillText(fmtTempo(tempo), W / 2 + 2, 52);
  ctx.fillStyle = '#fff'; ctx.fillText(fmtTempo(tempo), W / 2, 50);
  ctx.font = '12px sans-serif'; ctx.fillStyle = '#fbbf24';
  ctx.fillText(`${calcularPontos().toLocaleString('pt-BR')} pts`, W / 2, 72);
  // armas
  ctx.font = '18px sans-serif'; ctx.textAlign = 'left';
  let x = 8;
  for (const id in J.armas) { ctx.fillText(ARMAS[id].ic, x, 46); ctx.font = 'bold 10px sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText(J.armas[id].lv, x + 18, 54); ctx.font = '18px sans-serif'; x += 30; }
  // aviso
  if (avisoT > 0) {
    ctx.globalAlpha = Math.min(1, avisoT); ctx.textAlign = 'center'; ctx.font = 'bold 28px sans-serif';
    ctx.fillStyle = '#000'; ctx.fillText(avisoTxt, W / 2 + 2, H * 0.3 + 2);
    ctx.fillStyle = avisoCor; ctx.fillText(avisoTxt, W / 2, H * 0.3);
    ctx.globalAlpha = 1;
  }
  // joystick
  if (stick.ativo && estado === 'jogo') {
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(stick.ox, stick.oy, 50, 0, Math.PI * 2); ctx.stroke();
    const sx = stick.x - stick.ox, sy = stick.y - stick.oy, d = Math.hypot(sx, sy), f = d > 50 ? 50 / d : 1;
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    ctx.beginPath(); ctx.arc(stick.ox + sx * f, stick.oy + sy * f, 22, 0, Math.PI * 2); ctx.fill();
  }
}

// ---------------------------------------------------------------------
//  Telas (menu, pausa, ranking)
// ---------------------------------------------------------------------
const TELAS = ['telaMenu', 'telaNivel', 'telaPausa', 'telaFim', 'telaRanking'];
function esconderTelas() { TELAS.forEach((t) => $(t).classList.remove('ativa')); }
function mostrar(t) { esconderTelas(); $(t).classList.add('ativa'); }

function abrirMenu() {
  estado = 'menu';
  $('btnPausa').style.display = 'none';
  $('nome').value = save.nome || '';
  $('menuRank').innerHTML = htmlRank(save.pontos);
  mostrar('telaMenu');
}
function iniciar() {
  const nome = $('nome').value.trim();
  if (nome) { save.nome = nome; gravar(); }
  $('nome').blur();
  novaPartida();
  niveisPendentes = 0; baus = 0; bonusPontos = 0;
  esconderTelas();
  $('btnPausa').style.display = 'block';
  estado = 'jogo';
}
function pausar() {
  if (estado !== 'jogo') return;
  estado = 'pausa';
  const itens = [...Object.keys(J.armas).map((k) => `${ARMAS[k].ic} ${ARMAS[k].nome} nv${J.armas[k].lv}`),
    ...Object.keys(J.passivos).map((k) => `${PASSIVOS[k].ic} ${PASSIVOS[k].nome} nv${J.passivos[k]}`)];
  $('pausaItens').innerHTML = itens.join('<br>');
  mostrar('telaPausa');
}
function abrirRanking() {
  const atual = rankDe(save.pontos);
  $('tabRanks').innerHTML = '<tr><th>Rank</th><th>Pontos</th></tr>' + RANKS.map((r, i) =>
    `<tr style="${i === atual ? 'background:#1e293b' : ''}"><td style="color:${r.c};font-weight:700">${r.n}${i === atual ? ' ◀ você' : ''}</td><td>${r.pts.toLocaleString('pt-BR')}</td></tr>`).join('');
  $('tabHist').innerHTML = save.partidas.length
    ? '<tr><th>#</th><th>Pontos</th><th>Tempo</th><th>Abates</th></tr>' + save.partidas.slice(0, 10).map((p, i) =>
      `<tr><td>${i + 1}</td><td>${p.pts.toLocaleString('pt-BR')}</td><td>${fmtTempo(p.tempo)}</td><td>${p.abates}</td></tr>`).join('')
    : '<tr><td class="peq">Nenhuma partida ainda.</td></tr>';
  mostrar('telaRanking');
}
function compartilhar(comResultado) {
  const r = RANKS[rankDe(save.pontos)];
  let txt = `🧛 HORDA — ${save.nome || 'Jogador'} está no rank ${r.n.toUpperCase()} com ${save.pontos.toLocaleString('pt-BR')} pts!`;
  if (comResultado && ultimoResultado) {
    txt += `\nÚltima partida: ${ultimoResultado.pts.toLocaleString('pt-BR')} pts, sobrevivi ${fmtTempo(ultimoResultado.tempo)} e derrubei ${ultimoResultado.abates} monstros.`;
  }
  txt += '\nConsegue me passar? 😈';
  if (window.Android && window.Android.compartilhar) window.Android.compartilhar(txt);
  else if (navigator.share) navigator.share({ text: txt }).catch(() => {});
  else if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => alert('Texto copiado!'));
}

$('btnJogar').onclick = iniciar;
$('btnRanking').onclick = abrirRanking;
$('btnVoltar').onclick = abrirMenu;
$('btnComp').onclick = () => compartilhar(false);
$('btnComp2').onclick = () => compartilhar(true);
$('btnPausa').onclick = pausar;
$('btnContinuar').onclick = () => { esconderTelas(); estado = 'jogo'; };
$('btnDesistir').onclick = () => fimDePartida(true);
$('btnDeNovo').onclick = iniciar;
$('btnMenu').onclick = abrirMenu;

// Chamado pelo Android (botão voltar / app em segundo plano)
window.voltarAndroid = function () {
  if (estado === 'jogo') { pausar(); return true; }
  if (estado === 'pausa') { esconderTelas(); estado = 'jogo'; return true; }
  if (estado === 'fim' || $('telaRanking').classList.contains('ativa')) { abrirMenu(); return true; }
  return false; // no menu: deixa o Android fechar o app
};
window.pausarAndroid = function () { pausar(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) pausar(); });

// ---------------------------------------------------------------------
//  Laço principal
// ---------------------------------------------------------------------
let ultimo = performance.now();
function laco(agora) {
  const dt = Math.min(0.05, (agora - ultimo) / 1000);
  ultimo = agora;
  if (estado === 'jogo') atualizar(dt);
  if (J) desenhar();
  else { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.fillStyle = '#0b0f14'; ctx.fillRect(0, 0, W, H); }
  requestAnimationFrame(laco);
}
abrirMenu();
requestAnimationFrame(laco);
