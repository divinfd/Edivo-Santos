// Uso: DATABASE_URL=... BASE=https://vocacional-guanelianas.netlify.app node tests/teste_grupos.mjs
import crypto from 'node:crypto';
import { neon } from '/home/ubuntu/repos/Edivo-Santos/web/node_modules/@neondatabase/serverless/index.mjs';
const sql = neon(process.env.DATABASE_URL);
const BASE = process.env.BASE + '/api';
const sfx = crypto.randomBytes(3).toString('hex');
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
const id = {}, tok = {};
for (const [k, papel] of [['A1', 'admin'], ['A2', 'admin'], ['A3', 'admin'], ['J1', 'jovem'], ['J2', 'jovem'], ['J3', 'jovem']]) {
  const [u] = await sql.query("INSERT INTO usuarios (nome,email,senha_hash,papel,status) VALUES ($1,$2,'x',$3,'ativo') RETURNING id", [`Teste ${k}`, `t${k.toLowerCase()}-${sfx}@exemplo.test`, papel]);
  id[k] = u.id; tok[k] = crypto.randomBytes(24).toString('hex');
  await sql.query("INSERT INTO sessoes (token_hash,usuario_id,origem,expira_em) VALUES ($1,$2,$3, now()+interval '1 hour')", [sha(tok[k]), u.id, papel === 'admin' ? 'painel' : 'app']);
  if (papel === 'jovem') await sql.query("INSERT INTO dispositivos (token,usuario_id,idioma) VALUES ($1,$2,$3)", ['tk-' + k + sfx, u.id, k === 'J1' ? 'es' : 'pt']);
}
const falhas = [];
const ok = (c, n, x = '') => { console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (c ? '' : ' ' + JSON.stringify(x).slice(0, 300))); if (!c) falhas.push(n); };
async function req(m, cam, t, corpo, grupo) {
  const h = {}; if (t) h.authorization = 'Bearer ' + tok[t];
  if (grupo) h['x-grupo'] = String(grupo);
  if (corpo) h['content-type'] = 'application/json';
  const r = await fetch(BASE + cam, { method: m, headers: h, body: corpo ? JSON.stringify(corpo) : undefined });
  return [r.status, (r.headers.get('content-type') || '').includes('json') ? await r.json() : null];
}
const grupos = [];
try {
  let s, r;
  [s] = await req('POST', '/painel/grupos', 'A1', { nome: 'BR ' + sfx, idioma: 'pt' }); ok(s === 400, 'grupo sem senha recusado', s);
  [s] = await req('POST', '/painel/grupos', 'A1', { nome: 'BR ' + sfx, idioma: 'xx', senha: 'brasil123' }); ok(s === 400, 'idioma inválido recusado', s);
  [s, r] = await req('GET', '/painel/jovens', 'A1'); ok(s === 200 && r.some((j) => j.id === id.J1), 'admin vê jovem sem grupo (para aprovar)', s);
  const [s1, br] = await req('POST', '/painel/grupos', 'A1', { nome: 'BR ' + sfx, idioma: 'pt', senha: 'brasil123', membros: [id.J1, id.J3] }); ok(s1 === 201, 'cria grupo Brasil (pt)', br); grupos.push(br.id);
  const [s2, es] = await req('POST', '/painel/grupos', 'A2', { nome: 'ES ' + sfx, idioma: 'es', senha: 'espana123', membros: [id.J2, id.J1] }); ok(s2 === 201, 'cria grupo Espanha (es)', es); grupos.push(es.id);
  [s, r] = await req('GET', '/painel/grupos', 'A2'); const gEs = r.find((g) => g.id === es.id);
  ok(gEs && !r.some((g) => g.id === br.id), 'A2 vê só o grupo dele', r.map((g) => g.id));
  ok(gEs && !gEs.membros.includes(id.J1), 'A2 não consegue colocar jovem de outro grupo no seu', gEs?.membros);
  [s, r] = await req('GET', '/painel/grupos/outros', 'A2'); const o = r.find((g) => g.id === br.id);
  ok(o && o.idioma === 'pt' && !('membros' in o) && !('senha_hash' in o), 'A2 vê só nome/idioma do grupo Brasil', o);
  [s, r] = await req('GET', '/painel/jovens', 'A2'); ok(!r.some((j) => j.id === id.J1 || j.id === id.J3) && r.some((j) => j.id === id.J2), 'A2 não vê jovens do grupo Brasil', r.map((j) => j.id));
  [s] = await req('GET', `/painel/jovens/${id.J1}`, 'A2'); ok(s === 404, 'A2 não abre ficha do jovem do Brasil', s);
  [s] = await req('PUT', `/painel/grupos/${br.id}`, 'A2', { nome: 'x', idioma: 'es' }); ok(s === 404, 'A2 não edita grupo Brasil', s);
  [s] = await req('DELETE', `/painel/grupos/${br.id}`, 'A2'); ok(s === 404, 'A2 não exclui grupo Brasil', s);
  const [s3, at] = await req('POST', '/painel/atividades', 'A1', { titulo: 'Oración de la mañana', descricao: 'Rezamos juntos por las vocaciones.', grupos: [br.id] }); ok(s3 === 201, 'A1 cria oração para o Brasil', at);
  [s, r] = await req('POST', `/painel/atividades/${at.id}/publicar`, 'A1', {}); ok(s === 200, 'publica oração', r);
  [s] = await req('POST', '/painel/atividades', 'A2', { titulo: 'x', grupos: [br.id] }); ok(s === 400, 'A2 não publica para o grupo Brasil', s);
  [s, r] = await req('GET', '/painel/atividades', 'A2'); ok(!r.some((a) => a.id === at.id), 'A2 não vê a oração do Brasil', s);
  [s, r] = await req('GET', '/app/atividades', 'J1'); const aj = r.find((a) => a.id === at.id);
  ok(aj && aj.titulo !== 'Oración de la mañana', 'jovem do Brasil (celular em espanhol) recebe em português', aj);
  console.log('     título no app:', aj?.titulo, '|', aj?.descricao);
  [s, r] = await req('GET', '/app/atividades', 'J2'); ok(!r.some((a) => a.id === at.id), 'jovem da Espanha não recebe a oração do Brasil', s);
  [s, r] = await req('POST', '/app/mensagens', 'J1', { tipo: 'mensagem', texto: 'Oi equipe ' + sfx }); ok(s === 201, 'jovem do Brasil manda mensagem', r);
  [s, r] = await req('GET', '/painel/mensagens', 'A2'); ok(!r.some((m) => m.usuario_id === id.J1), 'A2 não vê a mensagem', s);
  [s, r] = await req('GET', '/painel/mensagens', 'A1'); ok(r.some((m) => m.usuario_id === id.J1), 'A1 vê a mensagem', s);
  [s, r] = await req('GET', '/painel/notificacoes', 'A2'); ok(s === 200, 'A2 abre notificações', s);
  [s, r] = await req('POST', `/painel/grupos/${br.id}/entrar`, 'A2', { senha: 'errada' }); ok(s === 403, 'senha errada recusada', s);
  [s, r] = await req('POST', `/painel/grupos/${br.id}/entrar`, 'A2', { senha: 'brasil123' }); ok(s === 200, 'senha certa: A2 entra', r);
  [s, r] = await req('GET', '/painel/jovens', 'A2'); ok(r.some((j) => j.id === id.J1), 'A2 agora vê jovem do Brasil', s);
  [s, r] = await req('GET', '/painel/mensagens', 'A2'); ok(r.some((m) => m.usuario_id === id.J1), 'A2 agora vê a mensagem', s);
  for (let i = 0; i < 5; i++) await req('POST', `/painel/grupos/${br.id}/entrar`, 'A3', { senha: 'x' + i });
  [s] = await req('POST', `/painel/grupos/${br.id}/entrar`, 'A3', { senha: 'brasil123' }); ok(s === 429, 'muitas tentativas bloqueadas', s);
  [s] = await req('PUT', `/painel/grupos/${br.id}`, 'A1', { nome: 'BR ' + sfx, idioma: 'pt', senha: 'novaSenha9', membros: [id.J1, id.J3] }); ok(s === 200, 'A1 troca a senha', s);
  const [, [g]] = [0, await sql.query('SELECT senha_hash FROM grupos WHERE id = $1', [br.id])]; ok(g.senha_hash.startsWith('scrypt$') && !g.senha_hash.includes('novaSenha9'), 'senha guardada com hash');
  [s, r] = await req('GET', '/painel/jovens', 'A3'); ok(!r.some((j) => j.id === id.J1), 'A3 sem senha continua sem ver', s);
  [s, r] = await req('GET', '/painel/jovens', 'A1', null, es.id); ok(s === 403, 'A1 não abre o grupo Espanha pelo cabeçalho', [s, r]);
  [s, r] = await req('GET', '/painel/grupos', 'A2', null, es.id); ok(s === 200 && r.length === 1 && r[0].id === es.id, 'dentro do grupo, só ele aparece', r);
  [s, r] = await req('GET', '/painel/jovens', 'A2', null, es.id); ok(r.some((j) => j.id === id.J2) && !r.some((j) => j.id === id.J1), 'dentro do grupo Espanha, só jovens dele', r.map((j) => j.id));
  [s, r] = await req('GET', '/painel/atividades', 'A2', null, es.id); ok(s === 200 && !r.some((a) => a.id === at.id), 'oração do Brasil não aparece no grupo Espanha', s);
  [s, r] = await req('GET', '/painel/atividades', 'A2', null, br.id); ok(s === 200 && r.some((a) => a.id === at.id), 'oração aparece dentro do grupo Brasil', s);
  const [s4, at2] = await req('POST', '/painel/atividades', 'A2', { titulo: 'Oración ES', descricao: 'x', para_todos: true }, es.id); ok(s4 === 201, 'cria oração dentro do grupo Espanha', at2);
  [s, r] = await req('GET', '/painel/atividades', 'A2', null, br.id); ok(!r.some((a) => a.id === at2.id), 'oração da Espanha não aparece no grupo Brasil', s);
  const [s5, jn] = await req('POST', '/painel/jovens', 'A2', { nome: 'Teste J4', email: `tj4-${sfx}@exemplo.test`, consentimento_confirmado: true, data_nascimento: '2000-01-01' }, es.id); ok(s5 === 201, 'cadastra jovem dentro do grupo', jn);
  if (jn?.id) id.J4 = jn.id;
  [s, r] = await req('GET', '/painel/grupos', 'A2', null, es.id); ok(r[0].membros.includes(jn?.id), 'jovem novo fica no grupo aberto', r[0].membros);
  [s] = await req('DELETE', `/painel/grupos/${es.id}`, 'A2'); ok(s === 200, 'A2 exclui o próprio grupo', s);
  [s, r] = await req('GET', '/painel/jovens', 'A2', null, es.id); ok(s === 403, 'grupo excluído não abre mais', s);
} finally {
  await sql.query('DELETE FROM atividades WHERE criado_por = ANY($1::int[])', [Object.values(id)]);
  await sql.query('DELETE FROM grupos WHERE id = ANY($1::int[])', [grupos]);
  await sql.query('DELETE FROM usuarios WHERE id = ANY($1::int[])', [Object.values(id)]);
  console.log(falhas.length ? `${falhas.length} falha(s)` : 'Todos os testes passaram');
}
