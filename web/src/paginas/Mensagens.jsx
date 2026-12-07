import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fmtDataHora, TIPOS_MENSAGEM } from '../api.js';
import { useCarregar } from '../App.jsx';

export function FotosMensagem({ id, total }) {
  const [urls, setUrls] = useState([]);
  useEffect(() => {
    let vivo = true;
    const criadas = [];
    (async () => {
      for (let n = 0; n < total; n++) {
        try {
          const buf = await api(`/painel/mensagens/${id}/fotos/${n}`);
          const u = URL.createObjectURL(new Blob([buf]));
          criadas.push(u);
          if (vivo) setUrls((x) => [...x, u]);
        } catch { /* foto indisponível */ }
      }
    })();
    return () => { vivo = false; criadas.forEach((u) => URL.revokeObjectURL(u)); };
  }, [id, total]);
  if (!total) return null;
  return (
    <div className="acoes" style={{ flexWrap: 'wrap' }}>
      {urls.map((u, i) => <a key={u} href={u} target="_blank" rel="noreferrer" title="Abrir foto"><img src={u} alt={`Foto ${i + 1}`} style={{ width: 120, height: 120, objectFit: 'cover', borderRadius: 8 }} /></a>)}
      {urls.length < total && <span className="mudo">Carregando fotos...</span>}
    </div>
  );
}

export default function Mensagens() {
  const [lista, erro, recarregar] = useCarregar(() => api('/painel/mensagens'));
  const [resp, setResp] = useState({});
  const [msg, setMsg] = useState('');
  async function responder(m) {
    setMsg('');
    try { await api(`/painel/mensagens/${m.id}/responder`, { metodo: 'POST', corpo: { resposta: resp[m.id] } }); setResp({ ...resp, [m.id]: '' }); recarregar(); }
    catch (e) { setMsg(e.message); }
  }
  async function excluir(m) {
    if (!confirm(`Excluir esta mensagem de ${m.jovem}? Ela também sumirá do aplicativo do jovem.`)) return;
    try { await api('/painel/mensagens/' + m.id, { metodo: 'DELETE' }); recarregar(); } catch (e) { setMsg(e.message); }
  }
  return (
    <>
      <h1>Mensagens dos jovens</h1>
      <p className="mudo">Dúvidas, pedidos e fotos enviados pela área "Contato" do aplicativo. Clique numa foto para vê-la em tamanho maior. A resposta aparece no app do jovem e ele recebe uma notificação.</p>
      {(erro || msg) && <div className="erro">{erro || msg}</div>}
      {(lista || []).map((m) => (
        <div key={m.id} className="cartao">
          <div className="acoes" style={{ margin: 0 }}><Link to={'/painel/jovens/' + m.usuario_id}><b>{m.jovem}</b></Link><span className="tag">{TIPOS_MENSAGEM[m.tipo] || m.tipo}</span><span className="mudo">{fmtDataHora(m.criado_em)}</span>{!m.resposta && <span className="tag ouro">aguardando resposta</span>}<button className="perigo" style={{ marginLeft: 'auto' }} onClick={() => excluir(m)}>Excluir</button></div>
          {m.texto && <p className="pre">{m.texto}</p>}
          <FotosMensagem id={m.id} total={(m.fotos || []).length} />
          {m.resposta ? <div className="ok pre">{m.resposta}<div className="mudo">Respondida por {m.respondida_por_nome} em {fmtDataHora(m.respondida_em)}</div></div> : (<>
            <textarea value={resp[m.id] || ''} onChange={(e) => setResp({ ...resp, [m.id]: e.target.value })} placeholder="Escreva sua resposta..." />
            <div className="acoes"><button disabled={!resp[m.id]?.trim()} onClick={() => responder(m)}>Enviar resposta</button></div>
          </>)}
        </div>
      ))}
      {lista && !lista.length && <p className="mudo">Nenhuma mensagem recebida.</p>}
    </>
  );
}
