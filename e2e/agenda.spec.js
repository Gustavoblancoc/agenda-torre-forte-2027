// Testes de ponta a ponta: cada teste abre a agenda limpa e faz o que uma pessoa faria.
import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { prepararBanco, SENHA } from './supabase-falso.js';

// Data fixa (7 de dezembro de 2026): a agenda abre em janeiro de 2027.
const AGORA = new Date('2026-12-07T10:00:00-03:00');

test.beforeEach(async ({ page }, info) => {
  const erros = [];
  page.on('pageerror', (e) => erros.push(`erro na página: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') erros.push(`console: ${m.text()}`); });
  info.erros = erros;
  page.on('dialog', (d) => { erros.push(`janela inesperada: ${d.message()}`); d.dismiss(); });
  await page.clock.setFixedTime(AGORA);
});

test.afterEach(async ({}, info) => {
  // Nenhum erro de JavaScript nem bloqueio da CSP pode aparecer em nenhum teste
  const relevantes = (info.erros || []).filter((e) => !/Failed to load resource|net::ERR_FAILED/.test(e));
  expect(relevantes, relevantes.join('\n')).toEqual([]);
});

const eventoBase = (banco, campos = {}) => ({ id: 'e0000000-0000-4000-8000-000000000001', data: '2027-01-15', horario: '19:30', titulo: 'Culto de jovens', autor: 'Gustavo', local: 'Templo sede', area_id: banco.area('Culto'), ...campos });
const dia = (page, n) => page.locator(`[data-dia="2027-01-${String(n).padStart(2, '0')}"]`);
const painel = (page) => page.locator('#panel');

async function entrar(page) {
  await page.goto('/editar');
  await page.fill('#senha', SENHA);
  await page.click('#loginBtn');
  await expect(page.locator('#modeTag')).toHaveText('Modo edição');
}

test('visitante vê o calendário, os feriados e os eventos, sem poder editar', async ({ page }) => {
  const banco = await prepararBanco(page);
  banco.eventos.push(eventoBase(banco));
  await page.goto('/');
  await expect(page.locator('#monthName')).toHaveText('janeiro');
  await expect(page.locator('#modeTag')).toHaveText('Somente visualização');
  await expect(page.locator('#status')).toContainText('1 evento(s) no ano');
  await expect(dia(page, 1)).toHaveClass(/isHol/);
  await expect(page.locator('#legend .chip')).toHaveCount(3);
  await expect(page.locator('#gerenciarAreas')).toHaveCount(0);

  await dia(page, 15).click();
  await expect(painel(page)).toContainText('Culto de jovens');
  await expect(painel(page)).toContainText('adicionado por Gustavo');
  await expect(painel(page).getByRole('link', { name: 'Google Agenda' })).toBeVisible();
  await expect(page.locator('#evForm')).toHaveCount(0);
  await expect(painel(page).getByRole('button', { name: /Editar/ })).toHaveCount(0);
  expect(banco.externos).toEqual([]);
});

test('texto com código aparece como texto e não é executado (XSS)', async ({ page }) => {
  const banco = await prepararBanco(page);
  const ataque = '<img src=x onerror="window.__xss=1">';
  banco.eventos.push(eventoBase(banco, { titulo: ataque, autor: '<b onmouseover=alert(1)>Eu</b>', local: '"><script>window.__xss=2</script>' }));
  banco.areas.push({ id: 'f0000000-0000-4000-8000-000000000009', nome: '<svg onload=alert(1)>', cor: 'red;background:url(javascript:alert(1))', ordem: 9 });
  await page.goto('/');
  await dia(page, 15).click();
  await expect(painel(page).locator('.t')).toHaveText(ataque);
  await expect(page.locator('#legend')).toContainText('<svg onload=alert(1)>');
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
  await expect(painel(page).locator('img, script, b[onmouseover]')).toHaveCount(0);
});

test('esconder uma área pela legenda tira os eventos dela do calendário', async ({ page }) => {
  const banco = await prepararBanco(page);
  banco.eventos.push(eventoBase(banco), eventoBase(banco, { id: 'e0000000-0000-4000-8000-000000000002', titulo: 'Congresso', area_id: banco.area('Congresso') }));
  await page.goto('/');
  await expect(page.locator('#months [data-m="0"] .n')).toHaveText('2');
  await page.getByRole('button', { name: 'Culto', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Culto', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#months [data-m="0"] .n')).toHaveText('1');
});

test('/editar pede a senha; senha errada é recusada', async ({ page }) => {
  await prepararBanco(page);
  await page.goto('/editar');
  await expect(page.locator('#login')).toBeVisible();
  await expect(page.locator('#agenda')).toBeHidden();
  await page.fill('#senha', 'chute');
  await page.click('#loginBtn');
  await expect(page.locator('#loginMsg')).toHaveText('Senha incorreta.');
  await expect(page.locator('#agenda')).toBeHidden();
});

test('equipe adiciona um evento e ele aparece no calendário', async ({ page }) => {
  const banco = await prepararBanco(page);
  await entrar(page);
  await dia(page, 20).click();
  await page.fill('#fTitulo', 'Ensaio do louvor');
  await page.fill('#fAutor', 'Fernando');
  await page.fill('#fHorario', '18:00');
  await page.fill('#fLocal', 'Sala 2');
  await painel(page).getByText('Congresso', { exact: true }).click();
  await page.click('#fSalvar');
  await expect(painel(page).locator('.item')).toContainText('Ensaio do louvor');
  await expect(dia(page, 20).locator('.ev, .dots i').first()).toBeAttached();
  expect(banco.eventos).toMatchObject([{ titulo: 'Ensaio do louvor', autor: 'Fernando', horario: '18:00', data: '2027-01-20', area_id: banco.area('Congresso') }]);
  // O formulário volta limpo, mas lembra o nome de quem lançou
  await expect(page.locator('#fTitulo')).toHaveValue('');
  await expect(page.locator('#fAutor')).toHaveValue('Fernando');
});

test('campos obrigatórios: avisa o que falta e não envia nada', async ({ page }) => {
  const banco = await prepararBanco(page);
  await entrar(page);
  await dia(page, 20).click();
  await page.fill('#fAutor', '');
  await page.click('#fSalvar');
  await expect(page.locator('#fMsg')).toHaveText('Preencha: título, seu nome, horário, local.');
  await expect(page.locator('#fTitulo')).toBeFocused();
  expect(banco.chamadas.filter((c) => c.nome === 'salvar_evento')).toEqual([]);
});

test('local "em breve" desativa o campo de endereço', async ({ page }) => {
  const banco = await prepararBanco(page);
  await entrar(page);
  await dia(page, 22).click();
  await page.fill('#fTitulo', 'Retiro');
  await page.fill('#fAutor', 'Ana');
  await page.fill('#fHorario', '08:00');
  await page.check('#fADefinir');
  await expect(page.locator('#fLocal')).toBeDisabled();
  await page.click('#fSalvar');
  await expect(painel(page).locator('.local.tbd')).toContainText('WhatsApp da Juventude');
  expect(banco.eventos[0].local).toContain('WhatsApp');
});

test('editar um evento e mudar a data leva para o novo mês', async ({ page }) => {
  const banco = await prepararBanco(page);
  banco.eventos.push(eventoBase(banco));
  await entrar(page);
  await dia(page, 15).click();
  await painel(page).getByRole('button', { name: 'Editar Culto de jovens' }).click();
  await expect(page.locator('#evForm h4')).toHaveText('Editando evento');
  await page.fill('#fTitulo', 'Culto especial');
  await page.fill('#fData', '2027-03-05');
  await page.click('#fSalvar');
  await expect(page.locator('#monthName')).toHaveText('março');
  await expect(painel(page).locator('#pTitle')).toHaveText('5 de março');
  await expect(painel(page).locator('.item')).toContainText('Culto especial');
  expect(banco.eventos[0]).toMatchObject({ titulo: 'Culto especial', data: '2027-03-05' });
});

test('excluir pede confirmação antes de apagar', async ({ page }) => {
  const banco = await prepararBanco(page);
  banco.eventos.push(eventoBase(banco));
  await entrar(page);
  await dia(page, 15).click();
  const excluir = painel(page).getByRole('button', { name: 'Excluir Culto de jovens' });
  await excluir.click();
  await expect(excluir).toHaveText('Confirmar?');
  expect(banco.eventos).toHaveLength(1);
  await excluir.click();
  await expect(painel(page)).toContainText('Nenhum evento neste dia ainda.');
  expect(banco.eventos).toHaveLength(0);
});

test('áreas: criar, nome repetido e área com eventos não pode ser excluída', async ({ page }) => {
  const banco = await prepararBanco(page);
  banco.eventos.push(eventoBase(banco));
  await entrar(page);
  await page.click('#gerenciarAreas');
  await page.fill('#aNome', 'Louvor');
  await page.click('#aCriar');
  await expect(page.locator('#legend')).toContainText('Louvor');
  expect(banco.areas.map((a) => a.nome)).toContain('Louvor');

  await page.fill('#aNome', 'culto');
  await page.click('#aCriar');
  await expect(page.locator('#aMsg')).toHaveText('Já existe uma área com esse nome.');

  await painel(page).getByRole('button', { name: 'Excluir Culto' }).click();
  await expect(page.locator('#aMsg')).toContainText('tem 1 evento(s)');
  expect(banco.areas.some((a) => a.nome === 'Culto')).toBe(true);
});

test('a entrada vale só para a aba aberta, e "Sair" volta para a senha', async ({ page }) => {
  await prepararBanco(page);
  await entrar(page);
  await page.reload();
  await expect(page.locator('#modeTag')).toHaveText('Modo edição');
  await page.click('#sair');
  await expect(page.locator('#login')).toBeVisible();
  await page.reload();
  await expect(page.locator('#login')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('agenda2027-senha'))).toBeNull();
});

test('se a senha da equipe mudar, quem estava editando volta para a entrada', async ({ page }) => {
  const banco = await prepararBanco(page);
  banco.eventos.push(eventoBase(banco));
  await entrar(page);
  banco.senha = 'senha-nova-da-equipe';
  await dia(page, 15).click();
  const excluir = painel(page).getByRole('button', { name: 'Excluir Culto de jovens' });
  await excluir.click();
  await excluir.click();
  await expect(page.locator('#login')).toBeVisible();
  await expect(page.locator('#loginMsg')).toHaveText('A senha da equipe mudou. Entre de novo.');
  expect(banco.eventos).toHaveLength(1);
});

test('salvar no calendário: o arquivo .ics é montado no próprio aparelho', async ({ page }) => {
  const banco = await prepararBanco(page);
  banco.eventos.push(eventoBase(banco));
  await page.goto('/');
  await dia(page, 15).click();
  const [download] = await Promise.all([page.waitForEvent('download'), painel(page).locator('[data-ics]').click()]);
  expect(download.suggestedFilename()).toBe('culto-de-jovens.ics');
  const ics = await readFile(await download.path(), 'utf8');
  expect(ics).toContain('SUMMARY:Culto de jovens');
  expect(ics).toContain('DTSTART:20270115T223000Z');
  expect(banco.externos).toEqual([]);
});

test('painel do dia: Esc fecha e o foco volta para o dia', async ({ page }) => {
  await prepararBanco(page);
  await page.goto('/');
  await dia(page, 10).click();
  await expect(page.locator('#overlay')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#overlay')).toBeHidden();
  await expect(dia(page, 10)).toBeFocused();
});

test('navegar pelos meses e pelas setas', async ({ page }) => {
  await prepararBanco(page);
  await page.goto('/');
  await expect(page.locator('#prev')).toBeDisabled();
  await page.click('#next');
  await expect(page.locator('#monthName')).toHaveText('fevereiro');
  await page.click('#months [data-m="11"]');
  await expect(page.locator('#monthName')).toHaveText('dezembro');
  await expect(page.locator('#next')).toBeDisabled();
  await expect(page.locator('[data-dia="2027-12-25"]')).toHaveClass(/isHol/);
});

test('sem conexão com o banco, avisa em vez de travar', async ({ page }) => {
  await prepararBanco(page);
  await page.route('https://agenda-teste.supabase.co/**', (r) => r.abort());
  await page.goto('/');
  await expect(page.locator('#status')).toHaveText('Não foi possível carregar a agenda. Verifique sua internet.');
  await expect(page.locator('#grid .cell').first()).toBeAttached();
});

test('sem configuração do banco, mostra um aviso claro', async ({ page }) => {
  await prepararBanco(page, { configurado: false });
  await page.goto('/');
  await expect(page.locator('#aviso')).toContainText('ainda não foi configurada');
});

test('cabeçalhos de segurança chegam em todas as páginas', async ({ page }) => {
  await prepararBanco(page);
  for (const caminho of ['/', '/editar']) {
    const resposta = await page.goto(caminho);
    const h = resposta.headers();
    expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(h['x-frame-options']).toBe('DENY');
    expect(h['x-content-type-options']).toBe('nosniff');
  }
});
