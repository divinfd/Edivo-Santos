import crypto from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { q, falha } from './core.mjs';

export const MAX_FOTOS = 3;
const loja = () => getStore({ name: 'fotos-mensagens', consistency: 'strong' });

function tipoImagem(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b.length > 12 && String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP') return 'image/webp';
  return null;
}

export async function guardarFoto(usuarioId, req) {
  const buf = new Uint8Array(await req.arrayBuffer());
  if (!buf.byteLength) falha(400, 'Foto vazia.');
  if (buf.byteLength > 4 * 1024 * 1024) falha(400, 'A foto pode ter no máximo 4 MB.');
  const tipo = tipoImagem(buf);
  if (!tipo) falha(400, 'Envie uma foto JPG, PNG ou WEBP.');
  const key = `u${usuarioId}/${Date.now()}-${crypto.randomBytes(8).toString('hex')}`;
  await loja().set(key, buf, { metadata: { tipo } });
  return key;
}

export async function validarFotos(usuarioId, lista) {
  if (!Array.isArray(lista) || !lista.length) return [];
  if (lista.length > MAX_FOTOS) falha(400, `Envie no máximo ${MAX_FOTOS} fotos.`);
  const keys = [...new Set(lista.map(String))];
  for (const k of keys) {
    if (!k.startsWith(`u${usuarioId}/`) || !(await loja().getMetadata(k))) falha(400, 'Foto não encontrada. Envie a foto de novo.');
  }
  return keys;
}

export async function lerFoto(mensagem, n) {
  const key = (mensagem.fotos || [])[Number(n)];
  if (!key) falha(404, 'Foto não encontrada.');
  const r = await loja().getWithMetadata(key, { type: 'arrayBuffer' });
  if (!r) falha(404, 'Foto não encontrada.');
  return new Response(r.data, { headers: { 'content-type': r.metadata?.tipo || 'image/jpeg', 'cache-control': 'private, max-age=86400' } });
}

export async function apagarFotos(keys) {
  for (const k of keys || []) await loja().delete(k).catch(() => {});
}

export async function apagarFotosDoUsuario(usuarioId) {
  const { blobs } = await loja().list({ prefix: `u${usuarioId}/` });
  await apagarFotos(blobs.map((b) => b.key));
}
