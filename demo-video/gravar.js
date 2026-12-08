const { chromium } = require('playwright');
const ExcelJS = require('/home/claude/Sistemas-camaras/node_modules/exceljs');
const fs = require('fs');
const path = require('path');

const B = 'http://localhost:3000';
const W = 1440, H = 900;
const OUT = '/home/claude/demo/video2';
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
const DUR = JSON.parse(fs.readFileSync('/home/claude/demo/narr/durs.json', 'utf8'));
const INICIOS = [];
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
  for (const l of linhas) {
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
  // Contexto sem vídeo só para preparar arquivos
  const prep = await browser.newContext();
  const pp = await prep.newPage();
  await pp.goto(B + '/login');
  await pp.fill('#email', 'secretaria@valeverde.mg.leg.br'); await pp.fill('#senha', 'camara123');
  await pp.click('button[type=submit]'); await pp.waitForURL(/proposicoes/);
  const arquivos = await prepararArquivos(prep);
  await prep.close();

  const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: OUT, size: { width: W, height: H } }, acceptDownloads: true, locale: 'pt-BR' });
  await ctx.addInitScript(INIT);
  T0 = Date.now();
  page = await ctx.newPage();
  const marcas = [];
  const t0 = Date.now();
  const marca = (n) => marcas.push([n, (Date.now() - t0) / 1000]);

  // ===== ABERTURA =====
  await ir('/login');
  await cartao('Demonstração', 'Assistente de IA para Câmaras Municipais', 'Redige, corrige e analisa proposições no padrão de cada Câmara, monta a pauta da sessão e publica a transparência das emendas (IN TCE-MG 05/2025).', 6000, 0);

  // ===== 1. LOGIN =====
  marca('login');
  await narr(1);
  await leg('1. Acesso seguro', 'Cada Câmara tem seus dados separados e cada usuário entra com o seu perfil');
  await esperar(1500);
  await digitar(page.locator('#email'), 'secretaria@valeverde.mg.leg.br', 35);
  await digitar(page.locator('#senha'), 'camara123', 60);
  await clicar(page.locator('button[type=submit]'), 200);
  await page.waitForURL(/proposicoes/); await page.waitForLoadState('networkidle');
  await narr(2);
  await leg('Lista de proposições da Câmara', 'Indicações, requerimentos, moções e projetos, com a situação de cada um');
  await esperar(3500);

  // ===== 2. REDIGIR =====
  await cartao('Parte 1', 'Botões de IA no editor', 'Redigir · Gerar ementa · Analisar · Corrigir', 3500, 3);
  marca('redigir');
  await narr(4);
  await leg('2. A vereadora só descreve a ideia em poucas linhas', 'A IA escreve a indicação completa no modelo oficial da Câmara');
  await clicar(page.getByRole('link', { name: 'Indicação (rascunho)' }), 300);
  await page.waitForURL(/proposicoes\/c/); await page.waitForLoadState('networkidle'); await esperar(1200);
  await digitar(page.locator('#ideia'), 'Pedir à Prefeitura quebra-molas e sinalização na Rua José Bento, em frente à Escola Municipal Dona Rita, no Bairro Santa Luzia. Carros passam em alta velocidade na saída dos alunos.', 18);
  await esperar(600);
  await leg('Clique em "Redigir"…', 'A IA usa o Regimento Interno, os modelos e o padrão de linguagem desta Câmara');
  await clicar(page.getByRole('button', { name: 'Redigir', exact: true }), 300);
  await page.getByRole('button', { name: 'Aplicar ao texto' }).waitFor({ timeout: 20000 });
  await narr(5);
  await leg('Pronto: indicação redigida em segundos', 'Já cita o artigo do Regimento e segue a estrutura do modelo oficial');
  await rolarAte(page.getByRole('heading', { name: 'Redigir' }), 100);
  await rolarDentro('aside .max-h-96', 6000);
  await esperar(800);
  await narr(6);
  await leg('"Aplicar ao texto" coloca a minuta no documento', 'O servidor ou vereador revisa: a IA nunca protocola sozinha');
  await clicar(page.getByRole('button', { name: 'Aplicar ao texto' }), 1200);
  await rolar(0, 1200);
  await rolarAte(page.locator('#texto'), 140, 1200);
  await esperar(2200);

  // ===== 3. EMENTA =====
  marca('ementa');
  await rolar(0, 900);
  await narr(7);
  await leg('3. "Gerar ementa": resumo do objeto em uma frase');
  await clicar(page.getByRole('button', { name: 'Gerar ementa' }), 300);
  await page.getByRole('button', { name: 'Usar como ementa' }).waitFor({ timeout: 20000 });
  await esperar(2500);
  await clicar(page.getByRole('button', { name: 'Usar como ementa' }), 600);
  await rolar(0, 800);
  await esperar(2000);

  // ===== 4. ANALISAR indicação =====
  marca('analisar-ind');
  await narr(8);
  await leg('4. "Analisar": confere Regimento, competência e técnica legislativa antes do protocolo');
  await clicar(page.getByRole('button', { name: 'Analisar' }), 300);
  await page.getByRole('heading', { name: 'Analisar' }).waitFor({ timeout: 20000 });
  await rolarAte(page.getByRole('heading', { name: 'Analisar' }), 100);
  await esperar(1200);
  await rolarDentro('aside .max-h-96', 4500);
  await clicar(page.getByRole('button', { name: 'Fechar' }), 500);

  // ===== 5. PROTOCOLO AUTOMÁTICO =====
  marca('protocolo');
  await rolar(0, 800);
  await narr(9);
  await leg('5. Salvar e protocolar', 'Numeração automática por tipo e ano, sem repetir número');
  await clicar(page.getByRole('button', { name: 'Salvar' }), 1200);
  await clicar(page.getByRole('button', { name: 'Protocolar' }), 2500);
  await page.waitForLoadState('networkidle');
  await rolar(0, 800);
  await leg('Protocolada: Indicação nº 2/' + ANO, 'O número entrou sozinho no texto do documento');
  await esperar(4000);

  // ===== 6. PROJETO DE LEI: ANALISAR + CORRIGIR =====
  marca('pl');
  await ir('/proposicoes');
  await narr(10);
  await leg('6. Agora um projeto de lei escrito às pressas, com erros', 'Vamos analisar e corrigir com a IA');
  await esperar(1500);
  await clicar(page.getByRole('link', { name: 'Projeto de Lei (rascunho)' }), 300);
  await page.waitForURL(/proposicoes\/c/); await page.waitForLoadState('networkidle'); await esperar(1000);
  await mover(page.locator('#texto'));
  await esperar(3500);
  await narr(11);
  await leg('"Analisar" aponta riscos jurídicos', 'Ex.: vício de iniciativa, conflito com o Regimento, técnica legislativa (LC 95/1998)');
  await clicar(page.getByRole('button', { name: 'Analisar' }), 300);
  await page.getByRole('heading', { name: 'Analisar' }).waitFor({ timeout: 20000 });
  await rolarAte(page.getByRole('heading', { name: 'Analisar' }), 100);
  await esperar(2500);
  await rolarDentro('aside .max-h-96', 9000);
  await esperar(1000);
  await clicar(page.getByRole('button', { name: 'Fechar' }), 500);
  await rolar(0, 800);

  marca('corrigir');
  await narr(12);
  await leg('7. "Corrigir": português, padrão do modelo e numeração dos artigos', 'Sem mudar o mérito. E mostra a lista do que foi alterado');
  await clicar(page.getByRole('button', { name: 'Corrigir' }), 300);
  await page.getByRole('button', { name: 'Aplicar ao texto' }).waitFor({ timeout: 20000 });
  await rolarAte(page.getByRole('heading', { name: 'Corrigir' }), 100);
  await esperar(2500);
  await rolarDentro('aside .max-h-96', 3500);
  await mover(page.locator('aside .text-xs.text-slate-600').last());
  await esperar(5500);
  await clicar(page.getByRole('button', { name: 'Aplicar ao texto' }), 800);
  await rolar(0, 800);
  await narr(13);
  await leg('Texto corrigido aplicado ao documento', 'Agora é salvar e protocolar');
  await mover(page.locator('#texto'));
  await esperar(3000);
  await clicar(page.getByRole('button', { name: 'Salvar' }), 1200);
  await clicar(page.getByRole('button', { name: 'Protocolar' }), 2500);
  await page.waitForLoadState('networkidle');
  await rolar(0, 600);
  await esperar(2000);

  // ===== 7. PAUTA =====
  await cartao('Parte 2', 'Pauta da sessão com IA', 'A secretaria escolhe as proposições e a IA organiza conforme a ordem dos trabalhos do Regimento', 3500, 14);
  marca('pauta');
  await ir('/pauta');
  await narr(15);
  await leg('8. Criar pauta: as proposições protocoladas já aparecem aqui', 'Basta marcar quais entram, informar a sessão e a data');
  await esperar(2500);
  await clicar(page.locator('#data'), 300);
  await page.locator('#data').pressSequentially('15122026', { delay: 80 });
  await esperar(500);
  await digitar(page.locator('#obs'), 'incluir homenagem aos professores da rede municipal no início', 25);
  await esperar(500);
  await clicar(page.getByRole('button', { name: 'Criar pauta com IA' }), 300);
  await page.locator('textarea.font-serif').waitFor({ timeout: 20000 });
  await narr(16);
  await leg('Pauta pronta, na ordem do Regimento Interno', 'Expediente, Ordem do Dia, explicações pessoais… e pode ser editada antes de publicar');
  await esperar(2500);
  await rolarDentro('textarea.font-serif', 9000);
  await clicar(page.getByRole('button', { name: /Marcar proposições/ }), 2500);

  // ===== 8. BASE DA CÂMARA =====
  await cartao('Parte 3', 'IA personalizada para cada Câmara', 'Regimento, Lei Orgânica e modelos da própria Câmara · protocolo configurável · controle de custo', 4000, 17);
  marca('base');
  await ir('/configuracoes');
  await narr(18);
  await leg('9. Uso da IA no mês, com custo estimado', 'Cada ação desta demonstração já aparece contada aqui');
  await esperar(4500);
  await mover(page.locator('#teto'));
  await narr(19);
  await leg('Cota mensal por perfil e teto da Câmara', 'Alertas em 70% e 90%: a Câmara nunca é surpreendida na fatura');
  await esperar(4500);
  const protocolo = page.getByRole('heading', { name: 'Protocolo', exact: true });
  await rolarAte(protocolo, 110);
  await narr(20);
  await leg('10. Protocolo: numeração automática ou manual', 'Para a Câmara que começa no meio do ano: informe o último número usado e o sistema continua');
  await esperar(2500);
  await clicar(page.locator('input[name=modo][value=MANUAL]'), 1200);
  await esperar(1500);
  await clicar(page.locator('input[name=modo][value=AUTOMATICA]'), 800);
  const ultimoReq = page.locator('#ultimo_REQUERIMENTO');
  if (await ultimoReq.count()) {
    await clicar(ultimoReq, 200);
    await ultimoReq.fill('');
    await ultimoReq.pressSequentially('57', { delay: 120 });
    await leg('Último requerimento já feito em ' + ANO + ': nº 57', 'O próximo protocolado pelo sistema será o nº 58');
    await esperar(3000);
    await clicar(page.getByRole('button', { name: 'Salvar protocolo' }), 1500);
    await page.waitForLoadState('networkidle');
  }
  await esperar(1500);
  await rolarAte(page.getByRole('heading', { name: 'Documentos de referência' }), 110);
  await narr(21);
  await leg('11. Base da Câmara: o que a IA conhece', 'Regimento Interno, Lei Orgânica e outras normas, que a IA consulta em toda resposta');
  await esperar(5000);
  await rolarAte(page.getByRole('heading', { name: 'Modelos de documento' }), 110);
  await narr(22);
  await leg('Modelos oficiais de cada tipo de documento', 'A Câmara ajusta o padrão e as regras de redação; a IA segue à risca');
  await esperar(3000);
  await rolar(await page.evaluate(() => window.scrollY + 500), 2500);
  await esperar(2000);

  // ===== 9. EMENDAS =====
  await cartao('Parte 4', 'Emendas parlamentares', 'Os 17 itens da IN TCE-MG 05/2025, documentos por link ou PDF e execução importada da planilha da Prefeitura', 4500, 23);
  marca('emendas');
  await ir('/emendas');
  await narr(24);
  await leg('12. Painel de emendas por ano', 'O selo mostra quantos dos 17 itens obrigatórios cada emenda já tem');
  await esperar(3000);
  await clicar(page.locator('select').first(), 300);
  await page.locator('select').first().selectOption(String(ANO));
  await esperar(500);
  await clicar(page.getByRole('button', { name: 'Ver' }), 300);
  await page.waitForLoadState('networkidle'); await esperar(2500);
  await narr(25);
  await leg('Emendas de ' + ANO + ' com empenhado, liquidado e pago', 'Colunas de execução opcionais, ligadas ou não por cada Câmara');
  await esperar(3500);
  await ir('/emendas?exercicio=' + (ANO + 1));
  await clicar(page.getByRole('link', { name: `EMD-${ANO + 1}-0001` }), 300);
  await page.waitForLoadState('networkidle'); await esperar(1500);
  await narr(26);
  await leg('13. Cadastro da emenda com os 17 itens da IN 05/2025', 'Cada campo traz o número do item da norma');
  await esperar(3000);
  await rolar(600, 2500); await esperar(2000);
  const arquivoPlano = page.locator('input[type=file]').first();
  await rolarAte(arquivoPlano, 300);
  await narr(27);
  await leg('Plano de trabalho e relatório de gestão: link OU arquivo PDF', 'Aqui anexamos o PDF do plano de trabalho');
  await esperar(2000);
  await mover(arquivoPlano);
  await arquivoPlano.setInputFiles(arquivos.pdf);
  await esperar(2500);
  await clicar(page.locator('form button[type=submit]').last(), 2500);
  await page.waitForLoadState('networkidle');
  await esperar(2000);

  marca('importar');
  await ir('/emendas/importar');
  await narr(28);
  await leg('14. Execução das emendas: importar a planilha da Prefeitura', 'Excel ou CSV. O sistema casa cada linha pelo número da emenda');
  await esperar(3500);
  const inArq = page.locator('input[name=arquivo]');
  await mover(inArq);
  await inArq.setInputFiles(arquivos.xlsx);
  await esperar(1500);
  await clicar(page.getByRole('button', { name: 'Ver o que vai mudar' }), 300);
  await page.locator('table').first().waitFor({ timeout: 20000 });
  await esperar(500);
  await rolarAte(page.locator('table').first(), 200);
  await narr(29);
  await leg('Prévia: mostra o que vai mudar antes de gravar', 'Valores atuais e novos de empenhado, liquidado e pago');
  await esperar(6000);
  await rolar(0, 800);
  const conf = page.getByRole('button', { name: /^Gravar \d/ }).first();
  await clicar(conf, 2500);
  await narr(30);
  await leg('Execução atualizada', 'O painel público mostra a fonte e a data de cada informação');
  await esperar(3500);

  // ===== 10. PAINEL PÚBLICO =====
  await cartao('Parte 5', 'Portal da transparência das emendas', 'Link público para colocar no site da Câmara, sem login', 3500, 31);
  marca('transparencia');
  await ir('/transparencia/vale-verde');
  await narr(32);
  await leg('15. Painel público de emendas', 'Totais aprovado, empenhado e pago, atualizados');
  await esperar(4000);
  await rolar(380, 2000);
  await narr(33);
  await leg('Gráficos por vereador, por área e por bairro');
  await esperar(4500);
  await rolar(1400, 2500);
  await narr(34);
  await leg('Lista completa com beneficiário, CNPJ e situação de cada emenda');
  await esperar(4000);
  await rolar(0, 1500);
  await narr(35);
  await leg('Dados abertos: baixe tudo em CSV com um clique', 'Atende à exigência de dados abertos da IN 05/2025');
  const dl = page.waitForEvent('download').catch(() => null);
  await clicar(page.getByRole('link', { name: /Baixar dados/ }).or(page.getByRole('button', { name: /Baixar dados/ })).first(), 300);
  const d = await dl; if (d) await d.saveAs(path.join(OUT, 'emendas.csv'));
  await esperar(3500);

  // ===== ENCERRAMENTO =====
  await leg('');
  await cartao('Câmara Municipal com IA', 'Menos tempo redigindo, mais segurança jurídica', 'IA treinada no Regimento e nos modelos da sua Câmara · pauta automática · protocolo · transparência das emendas conforme o TCE-MG', 7000, 36);
  marca('fim');

  const video = page.video();
  await ctx.close();
  const vp = await video.path();
  fs.renameSync(vp, path.join(OUT, 'bruto.webm'));
  fs.writeFileSync(path.join(OUT, 'marcas.json'), JSON.stringify(marcas, null, 1));
  fs.writeFileSync(path.join(OUT, 'inicios.json'), JSON.stringify(INICIOS));
  console.log('ok', marcas);
  await browser.close();
})().catch(async (e) => { console.error('ERRO', e); try { await page.screenshot({ path: OUT + '/erro.png' }); } catch {} process.exit(1); });
