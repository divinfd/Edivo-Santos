import React, { useState } from 'react';
import { api } from '../api.js';
import { useCarregar, useSessao, Modal } from '../App.jsx';

export const IDIOMAS = { pt: 'Português', es: 'Espanhol' };

function conferirSenha(ed) {
  if (ed.senha && ed.senha.length < 4) return 'A senha do grupo deve ter pelo menos 4 caracteres.';
  if (ed.senha && ed.senha !== ed.senha2) return 'As duas senhas não são iguais.';
  return '';
}

/** Tela inicial do painel: os grupos de quem entrou e os grupos protegidos dos outros administradores. */
export default function EspacoGrupos() {
  const { admin, escolherGrupo } = useSessao();
  const [grupos, erro] = useCarregar(() => api('/painel/grupos'));
  const [outros] = useCarregar(() => (admin ? api('/painel/grupos/outros') : Promise.resolve([])));
  const [novo, setNovo] = useState(null);
  const [entrar, setEntrar] = useState(null);
  const [msg, setMsg] = useState('');
  const abrir = (g) => escolherGrupo({ id: g.id, nome: g.nome, idioma: g.idioma });

  async function criar() {
    setMsg('');
    if (!novo.nome.trim()) return setMsg('Dê um nome ao grupo.');
    if (!novo.senha) return setMsg('Crie uma senha para o grupo.');
    const e = conferirSenha(novo);
    if (e) return setMsg(e);
    try {
      const r = await api('/painel/grupos', { metodo: 'POST', corpo: { nome: novo.nome, descricao: novo.descricao, idioma: novo.idioma, senha: novo.senha } });
      abrir({ id: r.id, nome: novo.nome.trim(), idioma: novo.idioma });
    } catch (e) { setMsg(e.message); }
  }
  async function confirmarEntrada() {
    setMsg('');
    try {
      await api(`/painel/grupos/${entrar.id}/entrar`, { metodo: 'POST', corpo: { senha: entrar.senha } });
      abrir(entrar);
    } catch (e) { setMsg(e.message); }
  }

  return (
    <>
      <h1>Grupos</h1>
      <p className="mudo">Escolha um grupo para trabalhar. Dentro dele ficam os jovens, as orações, os avisos, as mensagens e os encontros só daquele grupo, no idioma do grupo.</p>
      {erro && <div className="erro">{erro}</div>}
      <div className="grade-grupos">
        {(grupos || []).map((g) => (
          <button key={g.id} className="cartao-grupo" onClick={() => abrir(g)}>
            <b>{g.nome}</b>
            <span className="tag">{IDIOMAS[g.idioma] || 'Idioma do celular'}</span>
            <span className="mudo">{g.membros.length} jovem(ns)</span>
            {g.descricao && <span className="mudo">{g.descricao}</span>}
            <span className="abrir">Abrir grupo</span>
          </button>
        ))}
        {admin && (
          <button className="cartao-grupo novo" onClick={() => { setMsg(''); setNovo({ nome: '', descricao: '', idioma: 'es', senha: '', senha2: '' }); }}>
            <span className="mais">+</span>
            <b>Criar grupo</b>
          </button>
        )}
      </div>
      {grupos && !grupos.length && !admin && <p className="mudo">Você ainda não está em nenhum grupo. Peça a um administrador para colocá-lo num grupo.</p>}
      {admin && outros && outros.length > 0 && (
        <>
          <h2>Grupos de outros administradores</h2>
          <p className="mudo">Para abrir um destes grupos, é preciso a senha criada por quem cuida dele.</p>
          <div className="grade-grupos">
            {outros.map((g) => (
              <button key={g.id} className="cartao-grupo trancado" disabled={!g.tem_senha} onClick={() => { setMsg(''); setEntrar({ ...g, senha: '' }); }}>
                <b>{g.nome}</b>
                <span className="tag">{IDIOMAS[g.idioma] || 'Idioma do celular'}</span>
                <span className="abrir">{g.tem_senha ? 'Entrar com a senha' : 'Grupo sem senha'}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {novo && (
        <Modal fechar={() => setNovo(null)}>
          <h2 style={{ marginTop: 0 }}>Criar grupo</h2>
          <label>Nome do grupo</label><input autoFocus value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} placeholder="Ex.: Jovens do Brasil" />
          <label>Descrição (opcional)</label><input value={novo.descricao} onChange={(e) => setNovo({ ...novo, descricao: e.target.value })} />
          <label>Idioma do grupo</label>
          <select value={novo.idioma} onChange={(e) => setNovo({ ...novo, idioma: e.target.value })}><option value="es">Espanhol</option><option value="pt">Português</option></select>
          <div className="mudo">Os jovens do grupo recebem orações, avisos, encontros e a frase do dia neste idioma.</div>
          <label>Senha do grupo</label><input type="password" autoComplete="new-password" value={novo.senha} onChange={(e) => setNovo({ ...novo, senha: e.target.value })} />
          <label>Repita a senha</label><input type="password" autoComplete="new-password" value={novo.senha2} onChange={(e) => setNovo({ ...novo, senha2: e.target.value })} />
          <div className="mudo">Você já entra no grupo. Outros administradores só entram com esta senha.</div>
          {msg && <div className="erro">{msg}</div>}
          <div className="acoes"><button onClick={criar}>Criar e abrir</button><button className="sec" onClick={() => setNovo(null)}>Cancelar</button></div>
        </Modal>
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
    </>
  );
}

/** Dados do grupo aberto: nome, idioma, senha, responsáveis e jovens. */
export function DadosGrupo() {
  const { admin, usuario, grupo, escolherGrupo } = useSessao();
  const [grupos, erro, recarregar] = useCarregar(() => api('/painel/grupos'));
  const [jovens] = useCarregar(() => api('/painel/jovens'));
  const [equipe] = useCarregar(() => (admin ? api('/painel/equipe') : Promise.resolve([])));
  const [ed, setEd] = useState(null);
  const [msg, setMsg] = useState('');
  const [ok, setOk] = useState('');
  const g = (grupos || []).find((x) => x.id === grupo?.id);
  if (g && !ed) setEd({ nome: g.nome, descricao: g.descricao || '', idioma: g.idioma || 'es', senha: '', senha2: '', membros: g.membros, responsaveis: g.responsaveis.map((r) => r.id) });
  if (erro) return <div className="erro">{erro}</div>;
  if (!ed) return <p className="mudo">Carregando...</p>;
  const alternar = (campo, id) => setEd({ ...ed, [campo]: ed[campo].includes(id) ? ed[campo].filter((x) => x !== id) : [...ed[campo], id] });

  async function salvar() {
    setMsg(''); setOk('');
    const e = conferirSenha(ed);
    if (e) return setMsg(e);
    try {
      await api('/painel/grupos/' + grupo.id, { metodo: 'PUT', corpo: { nome: ed.nome, descricao: ed.descricao, idioma: ed.idioma, senha: ed.senha || undefined, membros: ed.membros, responsaveis: ed.responsaveis } });
      escolherGrupo({ id: grupo.id, nome: ed.nome.trim(), idioma: ed.idioma }, false);
      setEd({ ...ed, senha: '', senha2: '' });
      setOk('Grupo salvo.');
      recarregar();
    } catch (e) { setMsg(e.message); }
  }
  async function excluir() {
    if (!confirm(`Excluir o grupo "${g.nome}"? Os jovens continuam cadastrados, mas saem do grupo.`)) return;
    try { await api('/painel/grupos/' + grupo.id, { metodo: 'DELETE' }); escolherGrupo(null); } catch (e) { setMsg(e.message); }
  }

  return (
    <>
      <h1>Dados do grupo</h1>
      <div className="cartao">
        <div className="linha">
          <div><label>Nome</label><input value={ed.nome} disabled={!admin} onChange={(e) => setEd({ ...ed, nome: e.target.value })} /></div>
          <div><label>Idioma do grupo</label>
            <select value={ed.idioma} disabled={!admin} onChange={(e) => setEd({ ...ed, idioma: e.target.value })}><option value="es">Espanhol</option><option value="pt">Português</option></select></div>
        </div>
        <label>Descrição</label><input value={ed.descricao} disabled={!admin} onChange={(e) => setEd({ ...ed, descricao: e.target.value })} />
        {admin && (
          <div className="linha">
            <div><label>Nova senha do grupo (deixe em branco para manter)</label><input type="password" autoComplete="new-password" value={ed.senha} onChange={(e) => setEd({ ...ed, senha: e.target.value })} /></div>
            <div><label>Repita a nova senha</label><input type="password" autoComplete="new-password" value={ed.senha2} onChange={(e) => setEd({ ...ed, senha2: e.target.value })} /></div>
          </div>
        )}
      </div>
      {admin && (
        <div className="cartao">
          <h2 style={{ marginTop: 0 }}>Quem tem acesso ao grupo</h2>
          <p className="mudo">Administradores que entraram com a senha e responsáveis vocacionais do grupo. Desmarque para tirar o acesso de alguém.</p>
          {(equipe || []).filter((p) => p.id !== usuario.id).map((p) => (
            <label key={p.id} className="check"><input type="checkbox" checked={ed.responsaveis.includes(p.id)} onChange={() => alternar('responsaveis', p.id)} /> {p.nome} <span className="mudo">({p.papel === 'admin' ? 'administrador' : 'responsável'})</span></label>
          ))}
        </div>
      )}
      <div className="cartao">
        <h2 style={{ marginTop: 0 }}>Jovens do grupo</h2>
        <p className="mudo">Aparecem aqui os jovens do grupo e os que ainda não estão em nenhum grupo.</p>
        <div style={{ maxHeight: 320, overflowY: 'auto' }}>
          {(jovens || []).map((j) => <label key={j.id} className="check"><input type="checkbox" checked={ed.membros.includes(j.id)} onChange={() => alternar('membros', j.id)} /> {j.nome} <span className="mudo">{j.email}</span></label>)}
          {jovens && !jovens.length && <span className="mudo">Nenhum jovem.</span>}
        </div>
      </div>
      {msg && <div className="erro">{msg}</div>}{ok && <div className="ok">{ok}</div>}
      <div className="acoes"><button onClick={salvar}>Salvar</button>{admin && <button className="perigo" onClick={excluir}>Excluir grupo</button>}</div>
    </>
  );
}
