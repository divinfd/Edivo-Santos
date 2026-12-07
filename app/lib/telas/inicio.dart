import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../api.dart';
import '../comum.dart';
import '../idioma.dart';
import '../push.dart';
import 'conta.dart';
import 'contato.dart';
import 'encontros.dart';
import 'familia.dart';
import 'feedback.dart';
import 'liturgia.dart';
import 'oracao.dart';

class TelaPrincipal extends StatefulWidget {
  const TelaPrincipal({super.key});
  @override
  State<TelaPrincipal> createState() => _TelaPrincipalEstado();
}

class _TelaPrincipalEstado extends State<TelaPrincipal> {
  int _aba = 0;
  int _rodada = 0;
  int _pendentesAntes = Api.pendentes.value;

  @override
  void initState() {
    super.initState();
    registrarDispositivo();
    Api.sincronizar();
    aberturaPush.addListener(_abrirPush);
    Api.pendentes.addListener(_aoSincronizar);
    WidgetsBinding.instance.addPostFrameCallback((_) => _abrirPush());
  }

  @override
  void dispose() {
    aberturaPush.removeListener(_abrirPush);
    Api.pendentes.removeListener(_aoSincronizar);
    super.dispose();
  }

  void _aoSincronizar() {
    final n = Api.pendentes.value;
    if (n < _pendentesAntes && mounted) setState(() => _rodada++);
    _pendentesAntes = n;
  }

  void _abrirPush() {
    final t = aberturaPush.value;
    if (t == null || !mounted) return;
    aberturaPush.value = null;
    switch (t) {
      case 'atividade':
        setState(() => _aba = 2);
      case 'recebida':
        setState(() => _aba = 3);
      case 'mensagem':
        setState(() => _aba = 4);
      case 'encontro':
        Navigator.push(context, MaterialPageRoute(builder: (_) => const TelaEncontros()));
      default:
        Navigator.push(context, MaterialPageRoute(builder: (_) => const TelaAvisos()));
    }
  }

  void irPara(int aba) => setState(() => _aba = aba);

  @override
  Widget build(BuildContext context) {
    final paginas = [
      _Inicio(irPara: irPara, key: ValueKey('inicio$_rodada')),
      TelaLiturgia(key: ValueKey('liturgia$_rodada')),
      TelaOracao(key: ValueKey('oracao$_rodada')),
      TelaFeedback(key: ValueKey('feedback$_rodada')),
      TelaContato(key: ValueKey('contato$_rodada')),
    ];
    final abas = [tr('Início'), tr('Liturgia'), tr('Oração'), tr('Feedback'), tr('Contato')];
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light,
      child: Scaffold(
        body: Column(children: [
          _Cabecalho(completo: _aba == 0 && MediaQuery.sizeOf(context).height >= 600),
          Transform.translate(
            offset: const Offset(0, -22),
            child: _BarraAbas(abas: abas, atual: _aba, aoTocar: irPara),
          ),
          ValueListenableBuilder<int>(
            valueListenable: Api.pendentes,
            builder: (_, n, _) => n == 0
                ? const SizedBox.shrink()
                : MaterialBanner(
                    backgroundColor: const Color(0xFFFFF7E0),
                    content: Text(n == 1 ? tr('1 envio aguardando internet. Ele será enviado automaticamente.') : tr('{n} envios aguardando internet. Serão enviados automaticamente.', {'n': n})),
                    leading: const Icon(Icons.cloud_upload_outlined, color: dourado),
                    actions: [TextButton(onPressed: Api.sincronizar, child: Text(tr('Tentar agora')))],
                  ),
          ),
          Expanded(child: Transform.translate(offset: const Offset(0, -14), child: paginas[_aba])),
        ]),
      ),
    );
  }
}

class _Cabecalho extends StatelessWidget {
  final bool completo;
  const _Cabecalho({required this.completo});

  @override
  Widget build(BuildContext context) {
    const icone = TextStyle(color: Colors.white);
    return Container(
      width: double.infinity,
      decoration: const BoxDecoration(
        gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [azulEscuro, azul]),
        borderRadius: BorderRadius.vertical(bottom: Radius.circular(32)),
      ),
      child: SafeArea(
        bottom: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 4, 34),
          child: AnimatedSize(
            duration: const Duration(milliseconds: 200),
            alignment: Alignment.topCenter,
            child: Column(children: [
              Row(children: [
                if (completo) const Spacer() else ...[
                  Image.asset('assets/brasao.png', height: 38, semanticLabel: 'Brasão'),
                  const SizedBox(width: 10),
                  const Expanded(child: _Nome(tamanho: 15)),
                ],
                IconButton(tooltip: tr('Avisos'), color: icone.color, icon: const Icon(Icons.notifications_outlined), onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const TelaAvisos()))),
                IconButton(tooltip: tr('Minha conta'), color: icone.color, icon: const Icon(Icons.account_circle_outlined), onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const TelaConta()))),
              ]),
              if (completo)
                Padding(
                  padding: const EdgeInsets.fromLTRB(4, 0, 16, 0),
                  child: Column(children: [
                    Row(mainAxisSize: MainAxisSize.min, children: [
                      Image.asset('assets/brasao.png', height: 64, semanticLabel: 'Brasão'),
                      const SizedBox(width: 12),
                      const _Nome(tamanho: 22),
                    ]),
                    const SizedBox(height: 16),
                    Text(tr('“Permanecei perto de Maria e avançai com segurança.”'), textAlign: TextAlign.center, style: const TextStyle(color: Colors.white, fontSize: 17, fontStyle: FontStyle.italic, fontWeight: FontWeight.w600, height: 1.3)),
                    const SizedBox(height: 4),
                    Text('(${tr('São Luís Guanella')})', textAlign: TextAlign.center, style: const TextStyle(color: dourado, fontSize: 14, fontWeight: FontWeight.w700)),
                    const SizedBox(height: 10),
                    Text(fmtDataLonga(DateTime.now()), textAlign: TextAlign.center, style: const TextStyle(color: Colors.white70, fontSize: 14)),
                  ]),
                ),
            ]),
          ),
        ),
      ),
    );
  }
}

class _Nome extends StatelessWidget {
  final double tamanho;
  const _Nome({required this.tamanho});

  @override
  Widget build(BuildContext context) {
    return Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
      Text('Vocacional', style: TextStyle(color: Colors.white, fontSize: tamanho, fontWeight: FontWeight.w800, height: 1.1)),
      Text('Guanelianas', style: TextStyle(color: dourado, fontSize: tamanho, fontWeight: FontWeight.w800, height: 1.1)),
    ]);
  }
}

class _BarraAbas extends StatelessWidget {
  final List<String> abas;
  final int atual;
  final void Function(int) aoTocar;
  const _BarraAbas({required this.abas, required this.atual, required this.aoTocar});

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 14),
      padding: const EdgeInsets.all(6),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        boxShadow: [BoxShadow(color: azulEscuro.withValues(alpha: 0.12), blurRadius: 14, offset: const Offset(0, 4))],
      ),
      child: Row(children: [
        for (var i = 0; i < abas.length; i++)
          Expanded(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 2),
              child: Material(
                color: i == atual ? azulEscuro : Colors.transparent,
                borderRadius: BorderRadius.circular(16),
                child: InkWell(
                  borderRadius: BorderRadius.circular(16),
                  onTap: () => aoTocar(i),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 14),
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      child: Text(abas[i], maxLines: 1, style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: i == atual ? Colors.white : const Color(0xFF6B7595))),
                    ),
                  ),
                ),
              ),
            ),
          ),
      ]),
    );
  }
}

/// Separa a mensagem de boas-vindas da frase do dia que o servidor junta no fim (“frase”\n— autor).
(String, String?, String?) separarFrase(String texto) {
  final traco = texto.lastIndexOf('\n— ');
  if (traco < 0 || traco == 0 || texto[traco - 1] != '”') return (texto, null, null);
  final quebra = texto.lastIndexOf('\n\n“', traco);
  final inicio = quebra >= 0 ? quebra + 2 : (texto.startsWith('“') ? 0 : -1);
  if (inicio < 0) return (texto, null, null);
  return (
    quebra >= 0 ? texto.substring(0, quebra).trim() : '',
    texto.substring(inicio + 1, traco - 1).trim(),
    texto.substring(traco + 3).trim(),
  );
}

class _Inicio extends StatelessWidget {
  final void Function(int) irPara;
  const _Inicio({required this.irPara, super.key});

  @override
  Widget build(BuildContext context) {
    return Carregador<Map>(
      carregar: () async => Map.from(await Api.get('/app/inicio')),
      construir: (context, d, _) {
        final primeiro = (d['nome'] ?? '').toString().split(' ').first;
        final hora = DateTime.now().hour;
        final saudacao = hora < 12 ? tr('Bom dia') : (hora < 18 ? tr('Boa tarde') : tr('Boa noite'));
        final novas = (d['novas_atividades'] ?? 0) as int;
        final mensagemEs = (d['mensagem_espiritual_es'] ?? '').toString();
        final completa = emEspanhol && mensagemEs.isNotEmpty ? mensagemEs : tr((d['mensagem_espiritual'] ?? '').toString());
        final (mensagem, frase, autor) = separarFrase(completa);
        final modulos = [
          (Icons.menu_book, tr('Liturgia diária'), tr('Leituras e Evangelho do dia'), () => irPara(1)),
          (Icons.self_improvement, tr('Minha Oração'), tr('Orações e materiais para você'), () => irPara(2)),
          (Icons.videocam, tr('Encontros por vídeo'), tr('Chamadas de vídeo com o seu grupo'), () => Navigator.push(context, MaterialPageRoute(builder: (_) => const TelaEncontros()))),
          (Icons.diversity_3, tr('Família Guanelliana'), tr('São Luís Guanella e o carisma'), () => Navigator.push(context, MaterialPageRoute(builder: (_) => const TelaFamilia()))),
          (Icons.edit_note, tr('Meu Feedback'), tr('O que você partilhou'), () => irPara(3)),
          (Icons.forum, tr('Contato'), tr('Fale com a equipe vocacional'), () => irPara(4)),
        ];
        return ListView(padding: const EdgeInsets.fromLTRB(14, 14, 14, 24), children: [
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(22), border: Border.all(color: const Color(0xFFD6E0EE))),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('$saudacao, $primeiro!', style: const TextStyle(color: azulEscuro, fontSize: 22, fontWeight: FontWeight.w800)),
              if (mensagem.isNotEmpty) ...[
                const SizedBox(height: 10),
                Text(mensagem, style: const TextStyle(color: Color(0xFF3A4566), fontSize: 16, height: 1.4)),
              ],
            ]),
          ),
          if (frase != null && frase.isNotEmpty) ...[
            const SizedBox(height: 14),
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(22),
                gradient: const LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFFFFF8E1), Color(0xFFFFFDF6)]),
                border: Border.all(color: dourado.withValues(alpha: 0.6)),
              ),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(tr('Frase do dia'), style: const TextStyle(color: azulEscuro, fontSize: 20, fontWeight: FontWeight.w800)),
                const SizedBox(height: 12),
                Text('“$frase”', style: const TextStyle(color: Color(0xFF2B3350), fontSize: 17, fontStyle: FontStyle.italic, height: 1.45)),
                if (autor != null && autor.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  Text(autor, style: const TextStyle(color: douradoTexto, fontSize: 15, fontWeight: FontWeight.w700)),
                ],
              ]),
            ),
          ],
          if (d['encontro_aberto'] is Map) ...[
            const SizedBox(height: 10),
            Card(
              color: dourado,
              child: ListTile(
                leading: const Icon(Icons.videocam, color: azulEscuro),
                title: Text(tr('Encontro acontecendo agora'), style: const TextStyle(fontWeight: FontWeight.w700, color: azulEscuro)),
                subtitle: Text((d['encontro_aberto']['titulo'] ?? '').toString(), style: const TextStyle(color: azulEscuro)),
                trailing: FilledButton(onPressed: () => entrarNoEncontro(context, d['encontro_aberto']['id'] as int), child: Text(tr('Entrar'))),
              ),
            ),
          ],
          if (novas > 0) ...[
            const SizedBox(height: 10),
            Card(
              color: const Color(0xFFFFF7E0),
              child: ListTile(
                leading: const Icon(Icons.auto_awesome, color: dourado),
                title: Text(novas == 1 ? tr('Há 1 nova oração para você') : tr('Há {n} novas orações para você', {'n': novas})),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => irPara(2),
              ),
            ),
          ],
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsets.fromLTRB(8, 16, 8, 8),
            decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(22), border: Border.all(color: const Color(0xFFD6E0EE))),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 12),
                child: Text(tr('Acesse'), style: const TextStyle(color: azulEscuro, fontSize: 20, fontWeight: FontWeight.w800)),
              ),
              const SizedBox(height: 6),
              for (final m in modulos)
                ListTile(
                  contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 2),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                  leading: CircleAvatar(backgroundColor: dourado, child: Icon(m.$1, color: azulEscuro)),
                  title: Text(m.$2, style: const TextStyle(fontWeight: FontWeight.w700, color: azulEscuro)),
                  subtitle: Text(m.$3),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: m.$4,
                ),
            ]),
          ),
        ]);
      },
    );
  }
}
