import React, { useEffect, useState, createContext, useContext } from 'react';
import { Routes, Route, NavLink, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { api, getToken, setToken, getGrupo, setGrupo } from './api.js';
import Dashboard from './paginas/Dashboard.jsx';
import Jovens, { JovemDetalhe } from './paginas/Jovens.jsx';
import EspacoGrupos, { DadosGrupo, IDIOMAS } from './paginas/Grupos.jsx';
import Equipe from './paginas/Equipe.jsx';
import Atividades, { AtividadeEditor } from './paginas/Atividades.jsx';
import Respostas from './paginas/Respostas.jsx';
import Familia from './paginas/Familia.jsx';
import Frases from './paginas/Frases.jsx';
import Notificacoes from './paginas/Notificacoes.jsx';
import Encontros from './paginas/Encontros.jsx';
import Mensagens from './paginas/Mensagens.jsx';
import Configuracoes from './paginas/Configuracoes.jsx';
import MinhaConta from './paginas/MinhaConta.jsx';

export const Sessao = createContext(null);
export const useSessao = () => useContext(Sessao);

function Login({ aoEntrar }) {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);
  async function entrar(e) {
    e.preventDefault();
    setErro('');
    setCarregando(true);
    try {
      const r = await api('/auth/login', { metodo: 'POST', corpo: { email, senha, origem: 'painel' } });
      setToken(r.token);
      aoEntrar(r.usuario);
    } catch (e) {
      setErro(e.message);
    }
    setCarregando(false);
  }
  return (
    <div className="login">
      <form className="cartao" onSubmit={entrar}>
        <img src="/logo.png" alt="Hermanas Guanelianas" />
        <h1>Painel Vocacional</h1>
        <label>E-mail</label>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        <label>Senha</label>
        <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
        {erro && <div className="erro">{erro}</div>}
        <button style={{ width: '100%', marginTop: 16 }} disabled={carregando}>{carregando ? 'Entrando...' : 'Entrar'}</button>
        <p className="mudo" style={{ marginTop: 14 }}>Esqueceu a senha? Peça a um administrador para criar uma senha nova em "Equipe".</p>
      </form>
    </div>
  );
}

export default function App() {
  const [usuario, setUsuario] = useState(null);
  const [carregando, setCarregando] = useState(!!getToken());
  const [contadores, setContadores] = useState({});
  const [grupo, setGrupoAtual] = useState(getGrupo);
  const navegar = useNavigate();
  const local = useLocation();
  const naTelaDeGrupos = local.pathname === '/painel' || local.pathname === '/painel/';
  if (naTelaDeGrupos && getGrupo()) setGrupo(null);
  function escolherGrupo(g, ir = true) {
    setGrupo(g);
    setGrupoAtual(g);
    setContadores({});
    if (ir) navegar(g ? '/painel/inicio' : '/painel');
  }
  useEffect(() => { if (naTelaDeGrupos && grupo) setGrupoAtual(null); }, [naTelaDeGrupos]);

  useEffect(() => {
    if (getToken()) api('/auth/eu').then(setUsuario).catch(() => setToken(null)).finally(() => setCarregando(false));
    const sair = () => setUsuario(null);
    const semGrupo = () => { setGrupoAtual(null); navegar('/painel'); };
    window.addEventListener('sessao-expirada', sair);
    window.addEventListener('grupo-invalido', semGrupo);
    return () => { window.removeEventListener('sessao-expirada', sair); window.removeEventListener('grupo-invalido', semGrupo); };
  }, []);

  useEffect(() => {
    if (!usuario || !grupo) return;
    const atualizar = () => api('/painel/dashboard?dias=7').then((d) => setContadores(d.indicadores)).catch(() => {});
    atualizar();
    const t = setInterval(atualizar, 60000);
    return () => clearInterval(t);
  }, [usuario, grupo?.id]);

  if (carregando) return <div className="login"><div className="cartao">Carregando...</div></div>;
  if (!usuario) return <Login aoEntrar={(u) => { setUsuario(u); navegar('/painel'); }} />;

  const admin = usuario.papel === 'admin';
  async function sair() {
    try { await api('/auth/sair', { metodo: 'POST', corpo: {} }); } catch {}
    setToken(null);
    setGrupo(null);
    setGrupoAtual(null);
    setUsuario(null);
  }
  const noGrupo = (el) => (grupo ? <React.Fragment key={grupo.id}>{el}</React.Fragment> : <Navigate to="/painel" />);
  const B = ({ n }) => (n ? <span className="badge">{n}</span> : null);

  return (
    <Sessao.Provider value={{ usuario, admin, setUsuario, grupo, escolherGrupo, atualizarContadores: () => api('/painel/dashboard?dias=7').then((d) => setContadores(d.indicadores)) }}>
      <div className="layout">
        <nav className="menu">
          <div className="marca"><img src="/logo.png" alt="Hermanas Guanelianas" /><small>Painel Vocacional</small></div>
          {grupo ? (
            <>
              <div className="grupo-atual"><small>Grupo</small><b>{grupo.nome}</b><span className="mudo" style={{ color: '#c9d6e8' }}>{IDIOMAS[grupo.idioma] || ''}</span><br /><button onClick={() => escolherGrupo(null)}>← Todos os grupos</button></div>
              <NavLink to="/painel/inicio">Início</NavLink>
              <NavLink to="/painel/jovens">Jovens <B n={contadores.aguardando_aprovacao} /></NavLink>
              <NavLink to="/painel/atividades">Orações e materiais</NavLink>
              <NavLink to="/painel/respostas">Feedback <B n={contadores.respostas_nao_lidas} /></NavLink>
              <NavLink to="/painel/mensagens">Mensagens <B n={contadores.mensagens_abertas} /></NavLink>
              <NavLink to="/painel/encontros">Encontros por vídeo</NavLink>
              <NavLink to="/painel/notificacoes">Notificações</NavLink>
              <NavLink to="/painel/grupo">Dados do grupo</NavLink>
            </>
          ) : (
            <>
              <NavLink to="/painel" end>Grupos</NavLink>
              {admin && <div className="titulo-secao">Para todos os grupos</div>}
              {admin && <NavLink to="/painel/familia">Família Guanelliana</NavLink>}
              {admin && <NavLink to="/painel/frases">Frases do dia</NavLink>}
              {admin && <NavLink to="/painel/equipe">Equipe</NavLink>}
              {admin && <NavLink to="/painel/configuracoes">Configurações</NavLink>}
              <NavLink to="/painel/conta">Minha conta</NavLink>
            </>
          )}
          <div className="sair">{usuario.nome}<br /><span className="mudo" style={{ color: '#c9d6e8' }}>{admin ? 'Administrador' : 'Responsável vocacional'}</span><br /><button onClick={sair}>Sair</button></div>
        </nav>
        <main className="conteudo">
          <Routes>
            <Route path="/painel" element={<EspacoGrupos />} />
            <Route path="/painel/inicio" element={noGrupo(<Dashboard />)} />
            <Route path="/painel/jovens" element={noGrupo(<Jovens />)} />
            <Route path="/painel/jovens/:id" element={noGrupo(<JovemDetalhe />)} />
            <Route path="/painel/grupo" element={noGrupo(<DadosGrupo />)} />
            <Route path="/painel/atividades" element={noGrupo(<Atividades />)} />
            <Route path="/painel/atividades/:id" element={noGrupo(<AtividadeEditor />)} />
            <Route path="/painel/respostas" element={noGrupo(<Respostas />)} />
            <Route path="/painel/mensagens" element={noGrupo(<Mensagens />)} />
            <Route path="/painel/encontros" element={noGrupo(<Encontros />)} />
            <Route path="/painel/notificacoes" element={noGrupo(<Notificacoes />)} />
            <Route path="/painel/familia" element={<Familia />} />
            <Route path="/painel/frases" element={<Frases />} />
            <Route path="/painel/equipe" element={<Equipe />} />
            <Route path="/painel/configuracoes" element={<Configuracoes />} />
            <Route path="/painel/conta" element={<MinhaConta />} />
            <Route path="*" element={<Navigate to="/painel" />} />
          </Routes>
        </main>
      </div>
    </Sessao.Provider>
  );
}

export function useCarregar(fn, deps = []) {
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState('');
  const recarregar = () => fn().then((d) => { setDados(d); setErro(''); }).catch((e) => setErro(e.message));
  useEffect(() => { recarregar(); }, deps);
  return [dados, erro, recarregar, setDados];
}

export function Modal({ children, fechar }) {
  return (
    <div className="modal-fundo" onMouseDown={(e) => e.target === e.currentTarget && fechar()}>
      <div className="modal">{children}</div>
    </div>
  );
}
