import { q, q1, falha } from './core.mjs';

/**
 * Cada grupo só é visto por quem o criou, por quem entrou nele com a senha e pelos responsáveis
 * colocados nele. Administradores também veem os jovens que ainda não estão em nenhum grupo,
 * para poderem aprovar o cadastro e colocá-los no grupo.
 */
export const SEM_ACESSO_GRUPO = 'Você não tem acesso a este grupo.';

/** O painel trabalha dentro de um grupo por vez (cabeçalho X-Grupo): tudo fica limitado a ele. */
export async function aplicarGrupo(u, req) {
  const v = req.headers.get('x-grupo');
  if (!v) return u;
  const id = Number(v);
  if (!Number.isInteger(id) || !(await q1('SELECT 1 FROM grupo_responsaveis WHERE grupo_id = $1 AND usuario_id = $2', [id, u.id]))) falha(403, SEM_ACESSO_GRUPO);
  u.grupo = id;
  return u;
}

export async function jovensVisiveis(u) {
  const r = await q(
    `SELECT DISTINCT gm.usuario_id AS id FROM grupo_membros gm
       JOIN grupo_responsaveis gr ON gr.grupo_id = gm.grupo_id WHERE gr.usuario_id = $1 AND ($3::int IS NULL OR gm.grupo_id = $3)
     UNION
     SELECT u.id FROM usuarios u WHERE $2 AND u.papel = 'jovem'
        AND NOT EXISTS (SELECT 1 FROM grupo_membros gm WHERE gm.usuario_id = u.id)`,
    [u.id, u.papel === 'admin', u.grupo ?? null],
  );
  return r.map((x) => x.id);
}

export async function gruposVisiveis(u) {
  if (u.grupo) return [u.grupo];
  const r = await q('SELECT grupo_id AS id FROM grupo_responsaveis WHERE usuario_id = $1', [u.id]);
  return r.map((x) => x.id);
}

export async function exigeGrupoVisivel(u, id) {
  if (!(await gruposVisiveis(u)).includes(Number(id))) falha(404, 'Grupo não encontrado.');
}

export async function exigeJovemVisivel(u, id) {
  const v = await jovensVisiveis(u);
  const j = await q1("SELECT id FROM usuarios WHERE id = $1 AND papel = 'jovem'", [id]);
  if (!j || (v && !v.includes(Number(id)))) falha(404, 'Jovem não encontrado.');
}

export const SQL_ATIVIDADE_VISIVEL_JOVEM = `(
  a.publicar_em <= now() AND (
    a.status = 'publicada'
    OR (a.status = 'arquivada' AND (EXISTS (SELECT 1 FROM progresso p2 WHERE p2.atividade_id = a.id AND p2.usuario_id = $1)
                                  OR EXISTS (SELECT 1 FROM respostas r2 WHERE r2.atividade_id = a.id AND r2.usuario_id = $1)))
  ) AND (
    a.para_todos OR EXISTS (SELECT 1 FROM atividade_grupos ag JOIN grupo_membros gm ON gm.grupo_id = ag.grupo_id
                             WHERE ag.atividade_id = a.id AND gm.usuario_id = $1)
  ))`;

export async function exigeAtividadeVisivelJovem(u, id) {
  const a = await q1(`SELECT a.* FROM atividades a WHERE a.id = $2 AND ${SQL_ATIVIDADE_VISIVEL_JOVEM}`, [u.id, id]);
  if (!a) falha(404, 'Atividade não encontrada.');
  return a;
}

export async function exigeAtividadePainel(u, id, edicao = false) {
  const a = await q1('SELECT * FROM atividades WHERE id = $1', [id]);
  if (!a) falha(404, 'Atividade não encontrada.');
  if (a.criado_por === u.id) return a;
  const g = await gruposVisiveis(u);
  const doGrupo = await q1('SELECT 1 FROM atividade_grupos WHERE atividade_id = $1 AND grupo_id = ANY($2::int[])', [id, g]);
  if (!doGrupo && !(a.para_todos && !edicao)) falha(404, 'Atividade não encontrada.');
  if (edicao && u.papel !== 'admin') falha(403, 'Somente quem criou esta atividade (ou um administrador do grupo) pode alterá-la.');
  return a;
}

export const SQL_JOVEM_ELEGIVEL = `(
  a.para_todos OR EXISTS (SELECT 1 FROM atividade_grupos ag JOIN grupo_membros gm ON gm.grupo_id = ag.grupo_id
                           WHERE ag.atividade_id = a.id AND gm.usuario_id = u.id))`;
