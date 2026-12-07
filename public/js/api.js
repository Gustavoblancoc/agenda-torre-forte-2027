// Conversa com o banco (Supabase) pela API REST, sem biblioteca externa.
// A chave usada aqui é a "anon": pública por natureza. Ela só permite LER a agenda e chamar
// as funções que conferem a senha da equipe (veja supabase/schema.sql).
import { CONFIG } from './config.js';
import { limparArea, limparEvento } from './nucleo.js';

const TEMPO_LIMITE = 15000;

export const configurado = () =>
  typeof CONFIG?.url === 'string' && /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(CONFIG.url) &&
  typeof CONFIG?.chave === 'string' && CONFIG.chave.length > 20;

async function pedir(caminho, opcoes = {}) {
  const controle = new AbortController();
  const relogio = setTimeout(() => controle.abort(), TEMPO_LIMITE);
  try {
    const resposta = await fetch(`${CONFIG.url}/rest/v1/${caminho}`, {
      ...opcoes,
      signal: controle.signal,
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      headers: { apikey: CONFIG.chave, Authorization: `Bearer ${CONFIG.chave}`, 'Content-Type': 'application/json', ...opcoes.headers },
    });
    if (!resposta.ok) throw Object.assign(new Error(`HTTP ${resposta.status}`), { codigo: 'rede' });
    return await resposta.json();
  } catch (erro) {
    throw Object.assign(erro, { codigo: erro.codigo || 'rede' });
  } finally {
    clearTimeout(relogio);
  }
}

export async function carregar() {
  const [areas, eventos] = await Promise.all([
    pedir('areas?select=id,nome,cor,ordem&order=ordem.asc,nome.asc'),
    pedir('eventos?select=id,data,horario,titulo,autor,local,area_id&order=data.asc,horario.asc&limit=2000'),
  ]);
  if (!Array.isArray(areas) || !Array.isArray(eventos)) throw Object.assign(new Error('resposta inesperada'), { codigo: 'rede' });
  return {
    areas: areas.map(limparArea).filter(Boolean),
    eventos: eventos.map(limparEvento).filter(Boolean),
  };
}

// Chama uma função do banco. Devolve { ok: true, ... } ou { ok: false, erro: 'codigo' }.
async function funcao(nome, parametros) {
  try {
    const r = await pedir(`rpc/${nome}`, { method: 'POST', body: JSON.stringify(parametros) });
    return r && typeof r === 'object' && typeof r.ok === 'boolean' ? r : { ok: false, erro: 'rede' };
  } catch (erro) {
    return { ok: false, erro: erro.codigo || 'rede' };
  }
}

export const entrar = (senha) => funcao('entrar', { p_senha: senha });
export const salvarEvento = (senha, ev) => funcao('salvar_evento', {
  p_senha: senha, p_id: ev.id || null, p_data: ev.data, p_horario: ev.horario,
  p_titulo: ev.titulo, p_autor: ev.autor, p_local: ev.local, p_area: ev.area,
});
export const excluirEvento = (senha, id) => funcao('excluir_evento', { p_senha: senha, p_id: id });
export const salvarArea = (senha, area) => funcao('salvar_area', { p_senha: senha, p_id: area.id || null, p_nome: area.nome, p_cor: area.cor });
export const excluirArea = (senha, id) => funcao('excluir_area', { p_senha: senha, p_id: id });
