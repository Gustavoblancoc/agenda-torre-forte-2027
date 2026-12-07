// Gera public/js/config.js com o endereço do banco e a chave pública (anon) do Supabase.
// No Netlify isso roda sozinho a cada publicação, lendo as variáveis de ambiente
// SUPABASE_URL e SUPABASE_ANON_KEY. Assim nenhum endereço fica escrito no código.
//
// Uso local:  SUPABASE_URL=https://xxxx.supabase.co SUPABASE_ANON_KEY=eyJ... npm run config
import { writeFile } from 'node:fs/promises';

const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
const chave = (process.env.SUPABASE_ANON_KEY || '').trim();

if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) {
  console.error('SUPABASE_URL ausente ou inválida (esperado: https://xxxx.supabase.co).');
  process.exit(1);
}
// Trava de segurança: a chave "service_role" dá acesso total ao banco e NUNCA pode ir para o site.
const papel = (() => {
  try { return JSON.parse(Buffer.from(chave.split('.')[1], 'base64url').toString()).role; } catch { return null; }
})();
const chavePublicavel = /^sb_publishable_[\w-]+$/.test(chave);
if (!chavePublicavel && papel !== 'anon') {
  console.error('SUPABASE_ANON_KEY precisa ser a chave pública "anon" (ou "publishable"). Nunca use a service_role no site.');
  process.exit(1);
}

await writeFile(new URL('../public/js/config.js', import.meta.url),
  `// Gerado por scripts/config.mjs. Não edite à mão.\nexport const CONFIG = Object.freeze(${JSON.stringify({ url, chave })});\n`);
console.log(`config.js gerado para ${url}`);
