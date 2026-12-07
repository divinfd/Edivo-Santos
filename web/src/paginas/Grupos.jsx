import React, { useState } from 'react';
import { api } from '../api.js';
import { useCarregar, useSessao, Modal } from '../App.jsx';

const IDIOMAS = { pt: 'Português', es: 'Espanhol' };

export default function Grupos() {
  const { admin } = useSessao();
  const [grupos, erro, recarregar] = useCarregar(() => api('/painel/grupos'));
  const [outros, , recarregarOutros] = useCarregar(() => (admin ? api('/painel/grupos/outros') : Promise.resolve([])));
  const [jovens, , recarregarJovens] = useCarregar(() => api('/painel/jovens'));
  const [equipe] = useCarregar(() => (admin ? api('/painel/equipe') : Promise.resolve([])));
  const [ed, setEd] = useState(null);
  const [entrar, setEntrar] = useState(null);
  const [msg, setMsg] = useState('');
  const tudo = () => { recarregar(); recarregarOutros(); recarregarJovens(); };
  async function salvar() {
    setMsg('');
    if (!ed.id && !ed.senha) return setMsg('Crie uma senha para o grupo.');
    if (ed.senha && ed.senha !== ed.senha2) return setMsg('As duas senhas não são iguais.');
    try {
      const corpo = { nome: ed.nome, descricao: ed.descricao, idioma: ed.idioma, senha: ed.senha || undefined, membros: ed.membros, responsaveis: ed.responsaveis };
      if (ed.id) await api('/painel/grupos/' + ed.id, { metodo: 'PUT', corpo });
      else await api('/painel/grupos', { metodo: 'POST', corpo });
      setEd(null);
      tudo();
    } catch (e) { setMsg(e.message); }
  }
  async function confirmarEntrada() {
    setMsg('');
    try {
      await api(`/painel/grupos/${entrar.id}/entrar`, { metodo: 'POST', corpo: { senha: entrar.senha } });
      setEntrar(null);
      tudo();
    } catch (e) { setMsg(e.message); }
  }
  async function excluir(g) {
    if (!confirm(`Excluir o grupo "${g.nome}"? Os jovens continuam cadastrados.`)) return;
    try { await api('/painel/grupos/' + g.id, { metodo: 'DELETE' }); tudo(); } catch (e) { alert(e.message); }
  }
  const alternar = (campo, id) => setEd({ ...ed, [campo]: ed[campo].includes(id) ? ed[campo].filter((x) => x !== id) : [...ed[campo], id] });
  return (
    <>
      <h1>Grupos</h1>
      <p className="mudo">Cada grupo tem um idioma e uma senha. Os jovens do grupo recebem orações, avisos, encontros e a frase do dia no idioma do grupo. Só quem criou o grupo, quem entrou com a senha e os responsáveis colocados nele veem os jovens do grupo.</p>
      {admin && <div className="acoes"><button onClick={() => { setMsg(''); setEd({ nome: '', descricao: '', idioma: 'es', senha: '', senha2: '', membros: [], responsaveis: [] }); }}>Novo grupo</button></div>}
      {erro && <div className="erro">{erro}</div>}
      <h2>Meus grupos</h2>
      <table><thead><tr><th>Grupo</th><th>Idioma</th><th>Jovens</th><th>Responsáveis</th><th></th></tr></thead><tbody>
        {(grupos || []).map((g) => (
          <tr key={g.id}>
            <td><b>{g.nome}</b><div className="mudo">{g.descricao}</div>{!g.tem_senha && <div className="mudo">Sem senha: edite o grupo para criar uma.</div>}</td>
            <td>{IDIOMAS[g.idioma] || 'Idioma do celular'}</td>
            <td>{g.membros.length}</td>
            <td>{g.responsaveis.map((r) => <span key={r.id} className="tag">{r.nome}</span>)}</td>
            <td className="acoes">
              <button className="sec" onClick={() => { setMsg(''); setEd({ id: g.id, nome: g.nome, descricao: g.descricao || '', idioma: g.idioma || 'es', senha: '', senha2: '', membros: g.membros, responsaveis: g.responsaveis.map((r) => r.id) }); }}>Editar</button>
              {admin && <button className="perigo" onClick={() => excluir(g)}>Excluir</button>}
            </td>
          </tr>
        ))}
        {grupos && !grupos.length && <tr><td colSpan={5} className="mudo">Você ainda não está em nenhum grupo.</td></tr>}
      </tbody></table>
      {admin && outros && outros.length > 0 && (
        <>
          <h2>Outros grupos</h2>
          <p className="mudo">Grupos criados por outros administradores. Para ver os jovens de um deles, peça a senha a quem cuida do grupo.</p>
          <table><thead><tr><th>Grupo</th><th>Idioma</th><th></th></tr></thead><tbody>
            {outros.map((g) => (
              <tr key={g.id}>
                <td><b>{g.nome}</b></td>
                <td>{IDIOMAS[g.idioma] || 'Idioma do celular'}</td>
                <td className="acoes"><button className="sec" disabled={!g.tem_senha} onClick={() => { setMsg(''); setEntrar({ ...g, senha: '' }); }}>Entrar no grupo</button></td>
              </tr>
            ))}
          </tbody></table>
        </>
      )}
      {entrar && (
        <Modal fechar={() => setEntrar(null)}>
          <h2 style={{ marginTop: 0 }}>Entrar no grupo "{entrar.nome}"</h2>
          <label>Senha do grupo</label>
          <input type="password" autoFocus value={entrar.senha} onChange={(e) => setEntrar({ ...entrar, senha: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && confirmarEntrada()} />
          {msg && <div className="erro">{msg}</div>}
          <div className="acoes"><button onClick={confirmarEntrada}>Entrar</button><button className="sec" onClick={() => setEntrar(null)}>Cancelar</button></div>
        </Modal>
      )}
      {ed && (
        <Modal fechar={() => setEd(null)}>
          <h2 style={{ marginTop: 0 }}>{ed.id ? 'Editar grupo' : 'Novo grupo'}</h2>
          <label>Nome</label><input value={ed.nome} disabled={!admin} onChange={(e) => setEd({ ...ed, nome: e.target.value })} />
          <label>Descrição</label><input value={ed.descricao} disabled={!admin} onChange={(e) => setEd({ ...ed, descricao: e.target.value })} />
          <label>Idioma do grupo</label>
          <select value={ed.idioma} disabled={!admin} onChange={(e) => setEd({ ...ed, idioma: e.target.value })}>
            <option value="es">Espanhol</option><option value="pt">Português</option>
          </select>
          {admin && (<>
            <label>{ed.id ? 'Nova senha do grupo (deixe em branco para manter a atual)' : 'Senha do grupo'}</label>
            <input type="password" autoComplete="new-password" value={ed.senha} onChange={(e) => setEd({ ...ed, senha: e.target.value })} />
            {ed.senha && (<><label>Repita a senha</label><input type="password" autoComplete="new-password" value={ed.senha2} onChange={(e) => setEd({ ...ed, senha2: e.target.value })} /></>)}
            <div className="mudo">Outros administradores só entram no grupo com essa senha.</div>
            <label>Responsáveis vocacionais</label>
            <div>{(equipe || []).map((p) => <label key={p.id} className="check"><input type="checkbox" checked={ed.responsaveis.includes(p.id)} onChange={() => alternar('responsaveis', p.id)} /> {p.nome} <span className="mudo">({p.papel === 'admin' ? 'administrador' : 'responsável'})</span></label>)}</div>
          </>)}
          <label>Jovens do grupo</label>
          <div style={{ maxHeight: 260, overflowY: 'auto', border: '1px solid var(--borda)', borderRadius: 8, padding: 8 }}>
            {(jovens || []).map((j) => <label key={j.id} className="check"><input type="checkbox" checked={ed.membros.includes(j.id)} onChange={() => alternar('membros', j.id)} /> {j.nome} <span className="mudo">{j.email}</span></label>)}
            {jovens && !jovens.length && <span className="mudo">Nenhum jovem cadastrado.</span>}
          </div>
          {msg && <div className="erro">{msg}</div>}
          <div className="acoes"><button onClick={salvar}>Salvar</button><button className="sec" onClick={() => setEd(null)}>Cancelar</button></div>
        </Modal>
      )}
    </>
  );
}
