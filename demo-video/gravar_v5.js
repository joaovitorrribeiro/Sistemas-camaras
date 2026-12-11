const { chromium } = require('playwright');
const ExcelJS = require('/home/claude/Sistemas-camaras/node_modules/exceljs');
const fs = require('fs');
const path = require('path');

const B = 'http://localhost:3000';
const W = 1440, H = 900;
const OUT = '/home/claude/demo/v5/video';
const ANO = new Date().getFullYear();

const INIT = `
(() => {
  const css = \`
  #__leg{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);max-width:1180px;width:max-content;
    background:rgba(15,23,42,.92);color:#fff;font:600 25px/1.35 Inter,system-ui,sans-serif;padding:14px 28px;border-radius:14px;
    box-shadow:0 10px 30px rgba(0,0,0,.35);z-index:2147483646;text-align:center;transition:opacity .3s;pointer-events:none}
  #__leg small{display:block;font-weight:400;font-size:19px;color:#cbd5e1;margin-top:4px}
  #__cur{position:fixed;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;background:rgba(239,68,68,.35);
    border:3px solid #ef4444;z-index:2147483647;pointer-events:none;transition:transform .12s;left:-50px;top:-50px}
  #__cur.down{transform:scale(.6);background:rgba(239,68,68,.8)}
  #__card{position:fixed;inset:0;z-index:2147483645;display:flex;flex-direction:column;align-items:center;justify-content:center;
    background:linear-gradient(135deg,#0f2b4c,#1e4f82 60%,#2a6db0);color:#fff;font-family:Inter,system-ui,sans-serif;text-align:center;padding:60px}
  #__card .k{font-size:22px;letter-spacing:.2em;text-transform:uppercase;color:#93c5fd;margin-bottom:22px}
  #__card h1{font-size:60px;font-weight:700;margin:0 0 22px;line-height:1.1}
  #__card p{font-size:28px;color:#dbeafe;max-width:1050px;line-height:1.45;margin:0}
  \`;
  const ready = () => {
    if (!document.getElementById('__st')) { const s=document.createElement('style'); s.id='__st'; s.textContent=css; document.head.appendChild(s); }
    if (!document.getElementById('__cur')) { const c=document.createElement('div'); c.id='__cur'; document.body.appendChild(c);
      const p = JSON.parse(sessionStorage.getItem('__pos')||'null'); if (p) { c.style.left=p[0]+'px'; c.style.top=p[1]+'px'; } }
    window.__setLeg(sessionStorage.getItem('__leg')||'');
  };
  window.__setLeg = (html) => {
    sessionStorage.setItem('__leg', html||'');
    let l=document.getElementById('__leg');
    if (!html) { if (l) l.remove(); return; }
    if (!l) { l=document.createElement('div'); l.id='__leg'; document.body.appendChild(l); }
    l.innerHTML=html;
  };
  window.__card = (k,t,p) => {
    let c=document.getElementById('__card'); if (c) c.remove();
    if (!t) return;
    c=document.createElement('div'); c.id='__card'; c.innerHTML='<div class=k>'+k+'</div><h1>'+t+'</h1><p>'+(p||'')+'</p>'; document.body.appendChild(c);
  };
  document.addEventListener('mousemove', e => { const c=document.getElementById('__cur'); if(c){c.style.left=e.clientX+'px';c.style.top=e.clientY+'px';} sessionStorage.setItem('__pos', JSON.stringify([e.clientX,e.clientY])); }, true);
  document.addEventListener('mousedown', () => document.getElementById('__cur')?.classList.add('down'), true);
  document.addEventListener('mouseup', () => document.getElementById('__cur')?.classList.remove('down'), true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
})();`;

let page;
const esperar = (ms) => page.waitForTimeout(ms);
let pos = [W / 2, H / 2];

async function leg(texto, sub) {
  const html = texto ? texto + (sub ? `<small>${sub}</small>` : '') : '';
  await page.evaluate((h) => window.__setLeg(h), html);
}
const DUR = {};
JSON.parse(fs.readFileSync('/home/claude/demo/narr/durs.json', 'utf8')).forEach((d, i) => (DUR['o' + i] = d));
[3.396,7.079,6.766,4.441,7.706,6.269,8.359,3.866,4.754,6.766,4.519].forEach((d, i) => (DUR['n' + i] = d));
const INICIOS = {};
let T0 = 0, fimFala = 0;
async function narr(i) {
  const agora = Date.now();
  if (fimFala + 350 > agora) await page.waitForTimeout(fimFala + 350 - agora);
  INICIOS[i] = (Date.now() - T0) / 1000;
  fimFala = Date.now() + DUR[i] * 1000;
}
async function ateFimFala(extra = 0) {
  const r = fimFala + extra - Date.now();
  if (r > 0) await page.waitForTimeout(r);
}
async function cartao(k, t, p, ms = 4500, n = null) {
  await leg('');
  if (n !== null) await ateFimFala(0);
  await page.evaluate(([k, t, p]) => window.__card(k, t, p), [k, t, p]);
  const ini = Date.now();
  if (n !== null) { await narr(n); await esperar(400); await ateFimFala(700); }
  const r = ms - (Date.now() - ini); if (r > 0) await esperar(r);
  await page.evaluate(() => window.__card());
}
async function mover(loc) {
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.evaluate((el) => { const r = el.getClientRects()[0] || el.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; });
  const x = b.x + Math.min(b.width / 2, 120), y = b.y + b.height / 2;
  const passos = Math.max(15, Math.round(Math.hypot(x - pos[0], y - pos[1]) / 25));
  await page.mouse.move(x, y, { steps: passos });
  pos = [x, y];
  await esperar(250);
}
async function clicar(loc, depois = 600) {
  await mover(loc);
  await page.mouse.down(); await esperar(90); await page.mouse.up();
  await esperar(depois);
}
async function digitar(loc, texto, delay = 28) {
  await clicar(loc, 200);
  await loc.pressSequentially(texto, { delay });
}
async function rolar(y, ms = 1500) {
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'smooth' }), y);
  await esperar(ms);
}
async function rolarAte(loc, offset = 120, ms = 1500) {
  const y = await loc.evaluate((el, off) => el.getBoundingClientRect().top + window.scrollY - off, offset);
  await rolar(y, ms);
}
async function rolarDentro(sel, ms = 3000) {
  await page.evaluate(([sel, ms]) => {
    const el = document.querySelector(sel); if (!el) return;
    const fim = el.scrollHeight - el.clientHeight; const t0 = performance.now();
    const passo = (t) => { const k = Math.min(1, (t - t0) / ms); el.scrollTop = fim * k; if (k < 1) requestAnimationFrame(passo); };
    requestAnimationFrame(passo);
  }, [sel, ms]);
  await esperar(ms + 400);
}
async function ir(url) { await page.goto(B + url); await page.waitForLoadState('networkidle'); await esperar(500); }

async function prepararArquivos(ctx) {
  // Planilha "da Prefeitura" com a execução de algumas emendas de ANO
  const csv = await (await ctx.request.get(`${B}/emendas/importar/modelo?exercicio=${ANO}`)).text();
  const linhas = csv.replace(/^﻿/, '').trim().split(/\r?\n/).map((l) => l.split(';'));
  const cab = linhas.shift();
  const iCod = cab.indexOf('codigo'), iVal = cab.indexOf('valor_aprovado'), iEmp = cab.indexOf('empenhado'), iLiq = cab.indexOf('liquidado'), iPago = cab.indexOf('pago');
  const n = (s) => Number(String(s || '0').replace(',', '.')) || 0;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Execução');
  ws.addRow(['Código da emenda', 'Empenhado', 'Liquidado', 'Pago']);
  let mudou = 0;
  const vistos = new Set();
  for (const l of linhas) {
    const cod = l[iCod].replace(/"/g, '');
    if (!cod || vistos.has(cod)) continue;
    vistos.add(cod);
    const v = n(l[iVal]); let e = n(l[iEmp]), q = n(l[iLiq]), p = n(l[iPago]);
    if (mudou < 7 && p < v) {
      if (e === 0) { e = v; q = v * 0.5; p = v * 0.5; } else { e = v; q = v; p = v; }
      mudou++;
    }
    ws.addRow([l[iCod].replace(/"/g, ''), e, q, p]);
  }
  ws.columns.forEach((c) => (c.width = 20));
  const xlsx = path.join(OUT, `Execucao_emendas_Prefeitura_${ANO}.xlsx`);
  await wb.xlsx.writeFile(xlsx);

  // PDF do plano de trabalho
  const p2 = await ctx.newPage();
  await p2.setContent(`<html><body style="font-family:sans-serif;padding:60px"><h1>Plano de Trabalho</h1><h2>Emenda EMD-${ANO + 1}-0001</h2>
  <p>Objeto: pavimentação em bloquete de vias urbanas.</p><p>Metas, etapas e cronograma de execução.</p></body></html>`);
  const pdf = path.join(OUT, 'Plano_de_trabalho_EMD-0001.pdf');
  await p2.pdf({ path: pdf });
  await p2.close();
  return { xlsx, pdf };
}

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ['--lang=pt-BR'] });
  const prep = await browser.newContext();
  const pp = await prep.newPage();
  await pp.goto(B + '/login');
  await pp.fill('#email', 'admin@valeverde.mg.leg.br'); await pp.fill('#senha', 'camara123');
  await pp.click('button[type=submit]'); await pp.waitForURL(/proposicoes/);
  const arquivos = await prepararArquivos(prep);
  await prep.close();

  const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: OUT, size: { width: W, height: H } }, acceptDownloads: true, locale: 'pt-BR' });
  await ctx.addInitScript(INIT);
  T0 = Date.now();
  page = await ctx.newPage();
  const marcas = [];
  const marca = (n) => marcas.push([n, (Date.now() - T0) / 1000]);

  // ===== ABERTURA =====
  await ir('/login');
  await cartao('Demonstração', 'V5 Legis AI', 'Inteligência artificial para Câmaras Municipais: redige, corrige e analisa proposições, monta a pauta, escreve a ata das reuniões e publica a transparência das emendas.', 6000, 'o0');

  // ===== LOGIN =====
  marca('login');
  await narr('o1');
  await leg('Acesso seguro', 'Cada Câmara tem seus dados separados e cada usuário entra com o seu perfil');
  await esperar(1200);
  await digitar(page.locator('#email'), 'admin@valeverde.mg.leg.br', 35);
  await digitar(page.locator('#senha'), 'camara123', 60);
  await clicar(page.locator('button[type=submit]'), 200);
  await page.waitForURL(/proposicoes/); await page.waitForLoadState('networkidle');
  await narr('o2');
  await leg('Proposições da Câmara', 'Indicações, requerimentos, moções, projetos e outros documentos');
  await esperar(2500);
  await narr('n0');
  await leg('Cores por situação', 'Rascunho, protocolada, em pauta, aprovada…');
  await mover(page.locator('td span.rounded-full, td [class*="rounded-full"]').first());
  await esperar(1500);
  await mover(page.locator('td span.rounded-full, td [class*="rounded-full"]').last());
  await esperar(1500);

  // ===== IA NO EDITOR =====
  await cartao('Parte 1', 'Botões de IA no editor', 'Redigir · Gerar ementa · Analisar · Corrigir', 3500, 'o3');
  marca('redigir');
  await narr('o4');
  await leg('A vereadora só descreve a ideia em poucas linhas', 'A IA escreve a indicação completa no modelo oficial da Câmara');
  await clicar(page.getByRole('link', { name: 'Indicação (rascunho)' }), 300);
  await page.waitForURL(/proposicoes\/c/); await page.waitForLoadState('networkidle'); await esperar(1000);
  await digitar(page.locator('#ideia'), 'Pedir à Prefeitura quebra-molas e sinalização na Rua José Bento, em frente à Escola Municipal Dona Rita, no Bairro Santa Luzia.', 18);
  await clicar(page.getByRole('button', { name: 'Redigir', exact: true }), 300);
  await page.getByRole('button', { name: 'Aplicar ao texto' }).waitFor({ timeout: 20000 });
  await narr('o5');
  await leg('Indicação redigida em segundos', 'Cita o artigo do Regimento e segue o modelo oficial');
  await rolarAte(page.getByRole('heading', { name: 'Redigir' }), 100);
  await rolarDentro('aside .max-h-96', 5000);
  await narr('o6');
  await leg('"Aplicar ao texto" coloca a minuta no documento', 'A pessoa sempre revisa: a IA nunca protocola sozinha');
  await clicar(page.getByRole('button', { name: 'Aplicar ao texto' }), 1200);
  await rolarAte(page.locator('#texto'), 140, 1200);
  await esperar(1500);
  marca('ementa');
  await rolar(0, 800);
  await narr('o7');
  await leg('"Gerar ementa": o objeto em uma frase');
  await clicar(page.getByRole('button', { name: 'Gerar ementa' }), 300);
  await page.getByRole('button', { name: 'Usar como ementa' }).waitFor({ timeout: 20000 });
  await esperar(1500);
  await clicar(page.getByRole('button', { name: 'Usar como ementa' }), 600);
  await narr('o8');
  await leg('"Analisar": Regimento, competência e técnica legislativa');
  await clicar(page.getByRole('button', { name: 'Analisar' }), 300);
  await page.getByRole('heading', { name: 'Analisar' }).waitFor({ timeout: 20000 });
  await rolarAte(page.getByRole('heading', { name: 'Analisar' }), 100);
  await rolarDentro('aside .max-h-96', 4000);
  await clicar(page.getByRole('button', { name: 'Fechar' }), 400);
  marca('protocolo');
  await rolar(0, 800);
  await narr('o9');
  await leg('Salvar e protocolar', 'Numeração automática por tipo e ano (ou manual, se a Câmara preferir)');
  await clicar(page.getByRole('button', { name: 'Salvar', exact: true }), 1200);
  await clicar(page.getByRole('button', { name: 'Protocolar' }), 2500);
  await page.waitForLoadState('networkidle');
  await rolar(0, 600);
  await esperar(1500);

  // ===== ASSINATURA GOV.BR =====
  marca('govbr');
  await narr('n1');
  await leg('Assinatura eletrônica pelo Gov.br', 'Nesta demonstração, a tela do Gov.br é simulada');
  const btnGov = page.getByRole('button', { name: 'Assinar com Gov.br' });
  await rolarAte(btnGov, 300);
  await clicar(btnGov, 300);
  await page.waitForURL(/assinatura/); await page.waitForLoadState('networkidle'); await esperar(1000);
  await digitar(page.locator('#codigo'), '12345', 150);
  await clicar(page.getByRole('button', { name: 'Autorizar assinatura' }), 300);
  await page.waitForURL(/proposicoes\/c/, { timeout: 30000 }); await page.waitForLoadState('networkidle'); await esperar(1500);
  await leg('Documento assinado', 'O PDF assinado fica guardado junto da proposição');
  await esperar(2500);
  await ir('/proposicoes');
  await leg('Selo "Assinado" na lista de proposições');
  await esperar(3000);

  // ===== PROJETO DE LEI =====
  marca('pl');
  await narr('o10');
  await leg('Um projeto de lei escrito às pressas, com erros', 'Vamos analisar e corrigir com a IA');
  await clicar(page.getByRole('link', { name: /Projeto de Lei \(rascunho\)/ }), 300);
  await page.waitForURL(/proposicoes\/c/); await page.waitForLoadState('networkidle'); await esperar(800);
  await mover(page.locator('#texto'));
  await esperar(2000);
  await narr('o11');
  await leg('"Analisar" aponta riscos jurídicos', 'Vício de iniciativa, conflito com o Regimento, técnica legislativa (LC 95/1998)');
  await clicar(page.getByRole('button', { name: 'Analisar' }), 300);
  await page.getByRole('heading', { name: 'Analisar' }).waitFor({ timeout: 20000 });
  await rolarAte(page.getByRole('heading', { name: 'Analisar' }), 100);
  await esperar(1500);
  await rolarDentro('aside .max-h-96', 7000);
  await clicar(page.getByRole('button', { name: 'Fechar' }), 400);
  await rolar(0, 800);
  marca('corrigir');
  await narr('o12');
  await leg('"Corrigir": português, numeração dos artigos e padrão do modelo', 'Sem mudar o mérito. E lista o que foi alterado');
  await clicar(page.getByRole('button', { name: 'Corrigir' }), 300);
  await page.getByRole('button', { name: 'Aplicar ao texto' }).waitFor({ timeout: 20000 });
  await rolarAte(page.getByRole('heading', { name: 'Corrigir' }), 100);
  await esperar(1500);
  await rolarDentro('aside .max-h-96', 3000);
  await mover(page.locator('aside .text-xs.text-slate-600').last());
  await esperar(3000);
  await clicar(page.getByRole('button', { name: 'Aplicar ao texto' }), 800);
  await rolar(0, 800);
  await narr('o13');
  await leg('Texto corrigido, salvo e protocolado');
  await clicar(page.getByRole('button', { name: 'Salvar', exact: true }), 1200);
  await clicar(page.getByRole('button', { name: 'Protocolar' }), 2500);
  await page.waitForLoadState('networkidle');
  await rolar(0, 600);
  await esperar(1000);

  // ===== PERGUNTE À IA =====
  marca('pergunte');
  await ir('/pergunte');
  await narr('n2');
  await leg('Pergunte à IA', 'Dúvidas de administração pública, com base nas normas da própria Câmara');
  await esperar(1500);
  const caixa = page.locator('textarea').last();
  await digitar(caixa, 'Qual o quórum para aprovar uma emenda à Lei Orgânica?', 30);
  await clicar(page.getByRole('button', { name: 'Perguntar' }), 300);
  await page.getByText(/dois terços/).first().waitFor({ timeout: 20000 });
  await esperar(1000);
  await leg('Resposta clara, citando a norma', 'Só responde assuntos da administração pública e do trabalho da Câmara');
  await esperar(5000);

  // ===== PAUTA =====
  await cartao('Parte 2', 'Pauta e reuniões', 'Pauta com IA · gravação da reunião · transcrição · ata · resultados das votações', 3500, 'o14');
  marca('pauta');
  await ir('/pauta');
  await narr('o15');
  await leg('Criar pauta: as proposições protocoladas já aparecem aqui', 'Marque as que entram, informe a data e, se quiser, uma observação');
  await esperar(1200);
  await clicar(page.locator('#data'), 300);
  await page.locator('#data').pressSequentially('15122026', { delay: 80 });
  await digitar(page.locator('#obs'), 'incluir homenagem aos professores da rede municipal no início', 22);
  await clicar(page.getByRole('button', { name: 'Criar pauta com IA' }), 300);
  await page.locator('textarea.font-serif').waitFor({ timeout: 20000 });
  await narr('o16');
  await leg('Pauta pronta, na ordem do Regimento Interno', 'Pode ser editada antes de publicar');
  await esperar(1500);
  await rolarDentro('textarea.font-serif', 7000);
  await narr('n3');
  await leg('Guardar a pauta', 'As proposições passam para "em pauta"');
  await clicar(page.getByRole('button', { name: /Guardar pauta/ }), 2500);
  await page.waitForLoadState('networkidle');
  await rolarAte(page.getByRole('heading', { name: 'Pautas guardadas' }), 200);
  await esperar(2000);

  // ===== REUNIÃO E ATA =====
  marca('reuniao');
  await ir('/reunioes');
  await narr('n4');
  await leg('Reuniões e atas', 'Grave no celular durante a reunião, envie um arquivo ou grave a reunião online');
  await mover(page.getByRole('link', { name: /Gravar agora/ }).or(page.getByRole('button', { name: /Gravar agora/ })).first());
  await esperar(1500);
  await ir('/reunioes/nova');
  await digitar(page.locator('#tituloArq'), '32ª Reunião Ordinária', 35);
  await mover(page.locator('#arquivos'));
  await page.setInputFiles('#arquivos', '/home/claude/demo/v5/reuniao_32.mp3');
  await esperar(800);
  await clicar(page.getByRole('button', { name: 'Enviar', exact: true }), 300);
  await page.waitForURL(/reunioes\/c/, { timeout: 60000 }); await page.waitForLoadState('networkidle'); await esperar(1000);
  const ligar = page.getByRole('button', { name: 'Ligar pauta' });
  if (await ligar.count()) { await clicar(ligar, 1500); await page.waitForLoadState('networkidle'); }
  await rolar(0, 600);
  await leg('Transcrever o áudio');
  await clicar(page.getByRole('button', { name: 'Transcrever o áudio' }), 300);
  await page.getByRole('button', { name: /Gerar ata com IA/ }).waitFor({ timeout: 30000 });
  await esperar(1000);
  await leg('E a IA escreve a ata no modelo da Câmara');
  await clicar(page.getByRole('button', { name: /Gerar ata com IA/ }), 300);
  await page.getByRole('button', { name: /Finalizar ata/ }).waitFor({ timeout: 30000 });
  await page.waitForLoadState('networkidle'); await esperar(800);
  await rolarAte(page.getByRole('heading', { name: 'Ata', exact: true }), 100);
  await esperar(1500);
  await rolarDentro('textarea', 5000);
  marca('ata');
  await narr('n5');
  await leg('Presenças, votações, encaminhamentos e pendências', 'Cada pendência com responsável e prazo');
  await rolarAte(page.getByRole('heading', { name: 'Presenças' }), 100);
  await esperar(3500);
  await rolarAte(page.getByRole('heading', { name: 'Pendências' }), 100);
  await esperar(2500);
  await narr('n6');
  await leg('Resultados da pauta sugeridos pela ata', 'A secretaria confere e confirma; adiada volta para a fila da próxima pauta');
  await rolarAte(page.getByRole('heading', { name: 'Pauta e resultados' }), 100);
  await esperar(3000);
  await rolar(await page.evaluate(() => window.scrollY + 450), 1500);
  await clicar(page.getByRole('button', { name: 'Confirmar resultados' }), 2000);
  await page.waitForLoadState('networkidle');
  await rolar(0, 1000);
  await clicar(page.getByRole('button', { name: /Finalizar ata/ }), 2000);
  await page.waitForLoadState('networkidle'); await rolar(0, 600);
  await leg('Ata finalizada', 'Depois de finalizada, ela não pode mais ser alterada');
  await esperar(3000);
  await ir('/reunioes');
  const abaPend = page.getByRole('link', { name: /Pendências em aberto/ }).or(page.getByRole('button', { name: /Pendências em aberto/ })).first();
  if (await abaPend.count()) { await clicar(abaPend, 1500); await page.waitForLoadState('networkidle'); }
  await leg('Pendências em aberto de todas as reuniões');
  await esperar(3000);

  // ===== BASE DA CÂMARA =====
  await cartao('Parte 3', 'IA personalizada para cada Câmara', 'Regimento, Lei Orgânica e modelos da própria Câmara · protocolo · Gov.br · usuários e acessos · controle de custo', 4000, 'o17');
  marca('base');
  await ir('/configuracoes');
  await narr('o18');
  await leg('Uso da IA no mês, com custo estimado', 'Cada ação desta demonstração já aparece contada');
  await esperar(3000);
  await narr('o19');
  await mover(page.locator('#teto'));
  await leg('Cota mensal por perfil e teto da Câmara', 'Alertas em 70% e 90% do limite');
  await esperar(2500);
  await rolarAte(page.getByRole('heading', { name: 'Protocolo', exact: true }), 110);
  await narr('o20');
  await leg('Protocolo automático ou manual', 'Quem começa no meio do ano informa o último número usado e o sistema continua');
  await esperar(2500);
  await clicar(page.locator('input[name=modo][value=MANUAL]').first(), 1000);
  await clicar(page.locator('input[name=modo][value=AUTOMATICA]').first(), 800);
  await esperar(1500);
  for (const [h, t, sub] of [
    [/Assinatura com Gov\.br/, 'Assinatura com Gov.br', 'Simulação para conhecer, homologação e produção'],
    [/Gravação de reuniões/, 'Gravação de reuniões e atas', 'Serviço de transcrição, reunião online e modelo de ata da Câmara'],
    [/Emendas e portal/, 'Emendas e portal da transparência', 'Campos do PNTP, execução por empenho e avisos de teto e prazos'],
    [/Numeração das emendas/, 'Numeração das emendas', 'Também automática ou manual'],
  ]) {
    const hh = page.getByRole('heading', { name: h }).first();
    if (await hh.count()) { await rolarAte(hh, 110, 1300); await leg(t, sub); await esperar(2300); }
  }
  await rolarAte(page.getByRole('heading', { name: 'Documentos de referência' }), 110);
  await narr('o21');
  await leg('Base da Câmara: o que a IA conhece', 'Regimento Interno, Lei Orgânica e outras normas, consultadas em toda resposta');
  await esperar(3000);
  await rolarAte(page.getByRole('heading', { name: 'Modelos de documento' }), 110);
  await narr('o22');
  await leg('Modelos oficiais de cada tipo de documento', 'A Câmara define o padrão; a IA segue');
  await esperar(2500);
  const proprios = page.getByText('Modelos próprios da Câmara').first();
  if (await proprios.count()) await rolarAte(proprios, 200);
  await narr('n7');
  await leg('Modelos próprios: ofícios, portarias, memorandos…');
  await esperar(3000);

  // ===== USUÁRIOS =====
  marca('usuarios');
  await ir('/usuarios');
  await narr('n8');
  await leg('Usuários e acessos por perfil', 'Vereador e assessor veem só o que é do próprio gabinete');
  await esperar(2000);
  const acessos = page.getByText('Acessos por perfil').first();
  await clicar(acessos, 1500);
  await rolarAte(acessos, 120);
  await esperar(4500);

  // ===== EMENDAS =====
  await cartao('Parte 4', 'Emendas parlamentares', 'Os 17 itens da IN TCE-MG 05/2025, documentos por link ou PDF e execução importada da planilha da Prefeitura', 4500, 'o23');
  marca('emendas');
  await ir('/emendas');
  await narr('o24');
  await leg('Painel de emendas por ano', 'O selo mostra quantos dos 17 itens obrigatórios cada emenda já tem');
  await esperar(2500);
  await clicar(page.locator('select').first(), 300);
  await page.locator('select').first().selectOption(String(ANO));
  await clicar(page.getByRole('button', { name: 'Ver', exact: true }), 300);
  await page.waitForLoadState('networkidle'); await esperar(1500);
  await narr('o25');
  await leg('Empenhado, liquidado e pago', 'Colunas de execução opcionais para cada Câmara');
  await esperar(3000);
  await ir('/emendas?exercicio=' + (ANO + 1));
  await clicar(page.getByRole('link', { name: `EMD-${ANO + 1}-0001` }), 300);
  await page.waitForURL(/emendas\/c/); await page.waitForLoadState('networkidle'); await esperar(1000);
  await narr('o26');
  await leg('Cadastro com os 17 itens da IN 05/2025', 'Cada campo traz o número do item da norma');
  await esperar(2000);
  await rolar(600, 2000);
  const arquivoPlano = page.locator('input[type=file]').first();
  await rolarAte(arquivoPlano, 300);
  await narr('o27');
  await leg('Plano de trabalho e relatório de gestão: link OU PDF');
  await mover(arquivoPlano);
  await arquivoPlano.setInputFiles(arquivos.pdf);
  await esperar(1500);
  await clicar(page.locator('form button[type=submit]').last(), 2500);
  await page.waitForLoadState('networkidle');
  marca('importar');
  await ir('/emendas/importar');
  await narr('o28');
  await leg('Execução: importar a planilha da Prefeitura', 'Excel ou CSV, casando cada linha pelo número da emenda');
  await esperar(2000);
  const inArq = page.locator('input[name=arquivo]');
  await mover(inArq);
  await inArq.setInputFiles(arquivos.xlsx);
  await esperar(1000);
  await clicar(page.getByRole('button', { name: 'Ver o que vai mudar' }), 300);
  await page.locator('table').first().waitFor({ timeout: 20000 });
  await rolarAte(page.locator('table').first(), 200);
  await narr('o29');
  await leg('Prévia: o que vai mudar, antes de gravar');
  await esperar(4000);
  await rolar(0, 800);
  await clicar(page.getByRole('button', { name: /^Gravar \d/ }).first(), 2500);
  await narr('o30');
  await leg('Execução atualizada', 'Com a fonte e a data registradas');
  await esperar(2500);

  // ===== PORTAL =====
  await cartao('Parte 5', 'Portal da transparência das emendas', 'IN TCE-MG 05/2025 e PNTP · link público para o site da Câmara, sem login', 3500, 'o31');
  marca('transparencia');
  await ir('/transparencia/vale-verde');
  await narr('n9');
  await leg('Filtros por exercício, autor, tipo e objeto');
  await mover(page.locator('select').nth(1));
  await esperar(1200);
  await mover(page.locator('input').first());
  await esperar(1500);
  await narr('o32');
  await leg('Totais aprovado, empenhado e pago');
  await esperar(1500);
  await rolar(420, 1800);
  await narr('o33');
  await leg('Gráficos por vereador, por área e por bairro');
  await esperar(2500);
  await rolar(1500, 2200);
  await narr('o34');
  await leg('Lista completa de emendas');
  await esperar(2000);
  await narr('n10');
  await leg('Página de cada emenda com todos os dados', 'Inclusive a execução por empenho');
  await clicar(page.locator('a[href*="/emenda/"]').nth(3), 300);
  await page.waitForURL(/\/emenda\//); await page.waitForLoadState('networkidle'); await esperar(2500);
  await rolar(700, 2500);
  await esperar(1500);
  await page.goBack(); await page.waitForLoadState('networkidle'); await rolar(0, 800);
  await narr('o35');
  await leg('Dados abertos: CSV e Excel com um clique');
  const dl = page.waitForEvent('download', { timeout: 10000 }).catch(() => null);
  await clicar(page.getByRole('link', { name: /Baixar Excel/ }).first(), 300);
  await dl;
  await esperar(2500);

  // ===== FIM =====
  await leg('');
  await cartao('V5 Legis AI', 'Menos tempo redigindo, mais segurança jurídica', 'IA treinada no Regimento e nos modelos da sua Câmara · pauta e ata automáticas · assinatura Gov.br · transparência conforme o TCE-MG', 7000, 'o36');
  marca('fim');

  const video = page.video();
  await ctx.close();
  fs.renameSync(await video.path(), path.join(OUT, 'bruto.webm'));
  fs.writeFileSync(path.join(OUT, 'marcas.json'), JSON.stringify(marcas, null, 1));
  fs.writeFileSync(path.join(OUT, 'inicios.json'), JSON.stringify(INICIOS));
  console.log('ok', marcas);
  await browser.close();
})().catch(async (e) => { console.error('ERRO', e.message.split('\n').slice(0, 3).join(' ')); try { await page.screenshot({ path: OUT + '/erro.png' }); } catch {} process.exit(1); });
