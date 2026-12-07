// Servidor local para testar a agenda no computador, com as mesmas regras do Netlify:
// o endereço /editar abre a mesma página e os cabeçalhos de segurança são os mesmos.
// Uso: npm start  (abre em http://127.0.0.1:4173)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cabecalhosDeSeguranca } from './cabecalhos.mjs';

const raiz = fileURLToPath(new URL('../public/', import.meta.url));
const porta = Number(process.env.PORTA || 4173);
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };

createServer(async (req, res) => {
  let caminho = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (caminho === '/' || caminho === '/editar' || caminho === '/editar/') caminho = '/index.html';
  const arquivo = path.join(raiz, path.normalize(caminho));
  if (!arquivo.startsWith(raiz)) { res.writeHead(403).end(); return; } // impede sair da pasta public
  try {
    const conteudo = await readFile(arquivo);
    res.writeHead(200, { 'Content-Type': tipos[path.extname(arquivo)] || 'application/octet-stream', 'Cache-Control': 'no-store', ...cabecalhosDeSeguranca });
    res.end(conteudo);
  } catch {
    res.writeHead(404, cabecalhosDeSeguranca).end('Não encontrado');
  }
}).listen(porta, '127.0.0.1', () => console.log(`Agenda em http://127.0.0.1:${porta}`));
