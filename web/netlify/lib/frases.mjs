import { q } from './core.mjs';
import { traduzir } from './traducao.mjs';

let colunaDia;
export function garantirColunaDia() {
  colunaDia ||= q('ALTER TABLE frases ADD COLUMN IF NOT EXISTS dia TEXT')
    .catch((e) => { colunaDia = null; throw e; });
  return colunaDia;
}

/**
 * Frase de São Luís Guanella do dia (horário de Brasília): usa a frase marcada para a data (MM-DD);
 * se não houver, gira as frases sem data (ou todas, se todas tiverem data).
 */
export async function fraseDoDia() {
  await garantirColunaDia();
  const hoje = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
  const mmdd = `${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
  const lista = await q(
    `SELECT texto_pt, texto_es, dia FROM frases WHERE ativa AND (texto_pt <> '' OR texto_es <> '')
     ORDER BY (dia = $1) DESC NULLS LAST, (dia IS NULL) DESC, id`,
    [mmdd],
  );
  if (!lista.length) return null;
  let f = lista[0];
  if (f.dia !== mmdd) {
    const semData = lista.filter((l) => !l.dia);
    const giro = semData.length ? semData : lista;
    f = giro[Math.floor(Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()) / 86400000) % giro.length];
  }
  return { pt: f.texto_pt || f.texto_es, es: f.texto_es || f.texto_pt, texto_pt: f.texto_pt, texto_es: f.texto_es };
}

/** Junta a mensagem de boas-vindas com a frase do dia (aparece no app já instalado, sem atualização). */
export async function mensagensComFrase(c) {
  const f = await fraseDoDia();
  const noIdioma = (proprio, outro, para) => (proprio?.trim() ? proprio : outro ? traduzir(outro, para) : '');
  const [basePt, baseEs, frasePt, fraseEs] = await Promise.all([
    noIdioma(c.mensagem_espiritual, c.mensagem_espiritual_es, 'pt'),
    noIdioma(c.mensagem_espiritual_es, c.mensagem_espiritual, 'es'),
    f && noIdioma(f.texto_pt, f.texto_es, 'pt'),
    f && noIdioma(f.texto_es, f.texto_pt, 'es'),
  ]);
  const junta = (base, frase, nome) => (frase ? `${base ? base + '\n\n' : ''}“${frase}”\n— ${nome}` : base);
  return {
    mensagem_espiritual: junta(basePt, frasePt, 'São Luís Guanella'),
    mensagem_espiritual_es: junta(baseEs, fraseEs, 'San Luis Guanella'),
  };
}
