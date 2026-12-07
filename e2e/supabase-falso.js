// Um "Supabase de mentira" para os testes: responde às mesmas chamadas que o site faz,
// com as mesmas regras de senha e validação do supabase/schema.sql.
export const URL_BANCO = 'https://agenda-teste.supabase.co';
export const CHAVE = 'x.' + Buffer.from(JSON.stringify({ role: 'anon' })).toString('base64url') + '.y';
export const SENHA = 'senha-da-equipe-2027';

let seq = 0;
const novoId = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;
const texto = (v, max) => (typeof v === 'string' && !/[\u0000-\u001F]/.test(v) && v.trim().length >= 1 && v.trim().length <= max ? v.trim() : null);

export async function prepararBanco(page, { areas, eventos, configurado = true } = {}) {
  const banco = {
    senha: SENHA,
    areas: areas ?? [
      { id: novoId(), nome: 'Culto', cor: '#2F6FE4', ordem: 1 },
      { id: novoId(), nome: 'Congresso', cor: '#7B3FD1', ordem: 2 },
      { id: novoId(), nome: 'Orla', cor: '#E0559B', ordem: 3 },
    ],
    eventos: eventos ?? [],
    chamadas: [],
    externos: [],
  };
  banco.area = (nome) => banco.areas.find((a) => a.nome === nome).id;

  await page.route('**/js/config.js', (r) => r.fulfill({
    contentType: 'text/javascript',
    body: `export const CONFIG = ${JSON.stringify(configurado ? { url: URL_BANCO, chave: CHAVE } : {})};`,
  }));

  await page.route(`${URL_BANCO}/**`, async (rota) => {
    const req = rota.request();
    const caminho = new URL(req.url()).pathname.replace('/rest/v1/', '');
    if (req.headers().apikey !== CHAVE) return rota.fulfill({ status: 401, json: { message: 'sem chave' } });
    if (req.method() === 'GET' && caminho === 'areas') return rota.fulfill({ json: banco.areas });
    if (req.method() === 'GET' && caminho === 'eventos') return rota.fulfill({ json: banco.eventos });
    if (req.method() === 'POST' && caminho.startsWith('rpc/')) {
      const nome = caminho.slice(4);
      const p = req.postDataJSON();
      banco.chamadas.push({ nome, p });
      return rota.fulfill({ json: rpc(banco, nome, p) });
    }
    return rota.fulfill({ status: 404, json: {} });
  });

  // Qualquer outra conexão para fora do site é registrada (e bloqueada)
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:4173|agenda-teste\.supabase\.co)/, (r) => { banco.externos.push(r.request().url()); r.abort(); });
  return banco;
}

function rpc(b, nome, p) {
  if (p.p_senha !== b.senha) return { ok: false, erro: 'senha_incorreta' };
  if (nome === 'entrar') return { ok: true };
  if (nome === 'salvar_evento') {
    const titulo = texto(p.p_titulo, 80), autor = texto(p.p_autor, 40), local = texto(p.p_local, 120);
    if (!titulo || !autor || !local || !/^2027-\d\d-\d\d$/.test(p.p_data) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(p.p_horario)) return { ok: false, erro: 'dados_invalidos' };
    if (!b.areas.some((a) => a.id === p.p_area)) return { ok: false, erro: 'area_inexistente' };
    const dados = { data: p.p_data, horario: p.p_horario, titulo, autor, local, area_id: p.p_area };
    if (!p.p_id) { const id = novoId(); b.eventos.push({ id, ...dados }); return { ok: true, id }; }
    const ev = b.eventos.find((e) => e.id === p.p_id);
    if (!ev) return { ok: false, erro: 'nao_encontrado' };
    Object.assign(ev, dados);
    return { ok: true, id: ev.id };
  }
  if (nome === 'excluir_evento') { b.eventos = b.eventos.filter((e) => e.id !== p.p_id); return { ok: true }; }
  if (nome === 'salvar_area') {
    const nomeArea = texto(p.p_nome, 40);
    if (!nomeArea || !/^#[0-9A-Fa-f]{6}$/.test(p.p_cor)) return { ok: false, erro: 'dados_invalidos' };
    if (b.areas.some((a) => a.nome.toLowerCase() === nomeArea.toLowerCase() && a.id !== p.p_id)) return { ok: false, erro: 'nome_repetido' };
    if (!p.p_id) { const id = novoId(); b.areas.push({ id, nome: nomeArea, cor: p.p_cor, ordem: b.areas.length + 1 }); return { ok: true, id }; }
    Object.assign(b.areas.find((a) => a.id === p.p_id), { nome: nomeArea, cor: p.p_cor });
    return { ok: true, id: p.p_id };
  }
  if (nome === 'excluir_area') {
    if (b.eventos.some((e) => e.area_id === p.p_id)) return { ok: false, erro: 'area_em_uso' };
    b.areas = b.areas.filter((a) => a.id !== p.p_id);
    return { ok: true };
  }
  return { ok: false, erro: 'desconhecida' };
}
