import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ADMINISTRADOR, PARAMETROS_AMBIENTAIS } from '../constantes';
import { DEMONSTRACAO } from '../dados-demonstracao';
import {
  EstadoBiblioteca,
  VERSAO_DADOS,
  aplicarDemonstracao,
  codigoExemplar,
  migrarDaVersao1,
  normalizarExemplar,
  normalizarObra,
  normalizarSolicitacao,
  normalizarTransacao,
} from '../migracao';
import {
  DadosLivro,
  ESTADOS_CONSERVACAO,
  Exemplar,
  LivroCatalogo,
  Obra,
  ROTULOS_DISPONIBILIDADE,
  ResumoLivro,
} from '../models/livro.model';
import {
  DadosTroca,
  EventoSolicitacao,
  ROTULOS_STATUS,
  STATUS_ATIVOS,
  Solicitacao,
  StatusSolicitacao,
} from '../models/solicitacao.model';
import { Transacao } from '../models/transacao.model';
import { validarUrlImagem } from '../utils/imagem-url';
import { chaveObra, limparTexto } from '../utils/texto';
import { ArmazenamentoService, CHAVES_ARMAZENAMENTO, gerarId } from './armazenamento.service';
import { AuthService } from './auth.service';

// Resultado das operações, usado pelas telas para exibir mensagens.
export interface ResultadoOperacao {
  sucesso: boolean;
  mensagem: string;
}

// Indicadores exibidos na página de Resultados.
export interface IndicadoresAmbientais {
  livrosReutilizados: number;
  doacoes: number;
  trocas: number;
  folhasPoupadas: number;
  arvoresPreservadas: number;
}

// Números do painel administrativo.
export interface ResumoAdministrativo {
  obras: number;
  exemplares: number;
  disponiveis: number;
  reservados: number;
  entregues: number;
  pendentes: number;
  aceitas: number;
  concluidas: number;
}

const erro = (mensagem: string): ResultadoOperacao => ({ sucesso: false, mensagem });
const ok = (mensagem: string): ResultadoOperacao => ({ sucesso: true, mensagem });

@Injectable({ providedIn: 'root' })
export class BibliotecaService {
  private readonly armazenamento = inject(ArmazenamentoService);
  private readonly auth = inject(AuthService);

  private readonly _obras = signal<Obra[]>([]);
  private readonly _exemplares = signal<Exemplar[]>([]);
  private readonly _solicitacoes = signal<Solicitacao[]>([]);
  private readonly _transacoes = signal<Transacao[]>([]);
  private contadorExemplares = 0;
  private demoAplicadas: string[] = [];

  readonly catalogo = computed<LivroCatalogo[]>(() => {
    const exemplares = this._exemplares();
    return this._obras()
      .map((obra) => {
        const daObra = exemplares
          .filter((e) => e.obraId === obra.id)
          .sort((a, b) => a.codigo.localeCompare(b.codigo));
        return { obra, exemplares: daObra, disponiveis: daObra.filter((e) => e.disponibilidade === 'disponivel').length };
      })
      .filter((item) => item.exemplares.length > 0)
      .sort((a, b) => a.obra.titulo.localeCompare(b.obra.titulo, 'pt-BR'));
  });

  readonly categorias = computed(() =>
    [...new Set(this._obras().map((o) => o.categoria))].sort((a, b) => a.localeCompare(b, 'pt-BR')),
  );

  readonly exemplaresDisponiveis = computed(() =>
    this.catalogo().flatMap(({ obra, exemplares }) =>
      exemplares.filter((e) => e.disponibilidade === 'disponivel').map((exemplar) => ({ obra, exemplar })),
    ),
  );

  readonly solicitacoes = computed(() =>
    [...this._solicitacoes()].sort((a, b) => b.criadaEm.localeCompare(a.criadaEm)),
  );

  readonly pendentes = computed(() => this.solicitacoes().filter((s) => s.status === 'pendente'));
  readonly aceitas = computed(() => this.solicitacoes().filter((s) => s.status === 'aceita'));

  // Histórico: solicitações encerradas (aceitas também aparecem até serem concluídas).
  readonly historico = computed(() =>
    [...this._solicitacoes()]
      .filter((s) => s.status !== 'pendente')
      .sort((a, b) => b.atualizadaEm.localeCompare(a.atualizadaEm)),
  );

  readonly transacoes = computed(() => [...this._transacoes()].sort((a, b) => b.data.localeCompare(a.data)));

  readonly resumoAdministrativo = computed<ResumoAdministrativo>(() => {
    const exemplares = this._exemplares();
    const solicitacoes = this._solicitacoes();
    const contar = (status: StatusSolicitacao) => solicitacoes.filter((s) => s.status === status).length;
    return {
      obras: this.catalogo().length,
      exemplares: exemplares.length,
      disponiveis: exemplares.filter((e) => e.disponibilidade === 'disponivel').length,
      reservados: exemplares.filter((e) => e.disponibilidade === 'reservado').length,
      entregues: exemplares.filter((e) => e.disponibilidade === 'indisponivel').length,
      pendentes: contar('pendente'),
      aceitas: contar('aceita'),
      concluidas: contar('concluida'),
    };
  });

  readonly indicadores = computed<IndicadoresAmbientais>(() => {
    const porSolicitacao = new Map<string, Transacao>();
    for (const t of this._transacoes()) {
      porSolicitacao.set(t.solicitacaoId, t);
    }
    const concluidas = [...porSolicitacao.values()];
    const livrosReutilizados = concluidas.length;
    const folhasPoupadas = livrosReutilizados * PARAMETROS_AMBIENTAIS.folhasPorLivro;
    return {
      livrosReutilizados,
      doacoes: concluidas.filter((t) => t.tipo === 'doacao').length,
      trocas: concluidas.filter((t) => t.tipo === 'troca').length,
      folhasPoupadas,
      arvoresPreservadas: folhasPoupadas / PARAMETROS_AMBIENTAIS.folhasPorArvore,
    };
  });

  constructor() {
    this.inicializar();

    if (isPlatformBrowser(inject(PLATFORM_ID))) {
      window.addEventListener('storage', (evento) => {
        if (evento.key === null || evento.key.startsWith('reusae.')) {
          this.aplicarEstado(this.lerEstado());
        }
      });
    }
  }

  buscarExemplar(id: string): Exemplar | undefined {
    return this._exemplares().find((e) => e.id === id);
  }

  buscarObra(id: string): Obra | undefined {
    return this._obras().find((o) => o.id === id);
  }

  rotuloStatus(status: StatusSolicitacao): string {
    return ROTULOS_STATUS[status];
  }

  solicitarRetirada(exemplarId: string, clienteId: string): ResultadoOperacao {
    this.sincronizar();
    const validacao = this.validarNovaSolicitacao(exemplarId, clienteId);
    if (typeof validacao === 'string') {
      return erro(validacao);
    }
    const { obra, exemplar } = validacao;
    this.registrarSolicitacao('retirada', clienteId, obra, exemplar);
    return ok(
      `Solicitação enviada: exemplar ${exemplar.codigo} de "${obra.titulo}". Aguarde a análise do administrador.`,
    );
  }

  // Formulário "Solicitar troca": cria uma solicitação de troca pendente.
  solicitarTroca(dados: DadosTroca, clienteId: string): ResultadoOperacao {
    this.sincronizar();
    const titulo = limparTexto(dados.titulo, 200);
    const autor = limparTexto(dados.autor, 200);
    if (!titulo || !autor) {
      return erro('Informe o título e o autor do livro que você vai oferecer.');
    }
    if (!ESTADOS_CONSERVACAO.includes(dados.estado)) {
      return erro('Selecione o estado de conservação do livro oferecido.');
    }
    if (!dados.exemplarDesejadoId) {
      return erro('Selecione o exemplar que você deseja receber.');
    }
    const validacao = this.validarNovaSolicitacao(dados.exemplarDesejadoId, clienteId);
    if (typeof validacao === 'string') {
      return erro(validacao);
    }
    const { obra, exemplar } = validacao;
    this.registrarSolicitacao('troca', clienteId, obra, exemplar, { titulo, autor, estado: dados.estado });
    return ok(
      `Solicitação de troca enviada: "${titulo}" por "${obra.titulo}" (${exemplar.codigo}). Aguarde a análise do administrador.`,
    );
  }

  cancelarPeloCliente(solicitacaoId: string, clienteId: string): ResultadoOperacao {
    this.sincronizar();
    const sessao = this.auth.sessao();
    if (sessao?.perfil !== 'cliente' || sessao.clienteId !== clienteId) {
      return erro('Entre como cliente para cancelar as suas solicitações.');
    }
    const s = this._solicitacoes().find((x) => x.id === solicitacaoId);
    if (!s || s.clienteId !== clienteId) {
      return erro('Solicitação não encontrada.');
    }
    if (s.status === 'aceita') {
      return erro('Esta solicitação já foi aceita. Para cancelar, procure a equipe responsável.');
    }
    if (s.status !== 'pendente') {
      return erro(`Esta solicitação não pode ser cancelada (status: ${ROTULOS_STATUS[s.status]}).`);
    }
    this.mudarStatus(s.id, 'cancelada', sessao.nome, 'Cancelada pelo cliente.');
    this.salvar();
    return ok(`Solicitação de "${s.livroDesejado.titulo}" cancelada.`);
  }

  cadastrarLivro(dados: DadosLivro): ResultadoOperacao {
    this.sincronizar();
    const negado = this.exigirAdministrador();
    if (negado) {
      return negado;
    }
    const validos = this.validarDadosLivro(dados);
    if (typeof validos === 'string') {
      return erro(validos);
    }

    const agora = new Date().toISOString();
    const existente = this._obras().find((o) => chaveObra(o.titulo, o.autor) === chaveObra(validos.titulo, validos.autor));
    let obra: Obra;
    if (existente) {
      // Mantém os dados da obra e só preenche o que estiver vazio.
      obra = {
        ...existente,
        categoria: existente.categoria === 'Sem categoria' ? validos.categoria : existente.categoria,
        descricao: existente.descricao || validos.descricao,
        imagemUrl: existente.imagemUrl || validos.imagemUrl,
      };
      this._obras.update((lista) => lista.map((o) => (o.id === obra.id ? obra : o)));
    } else {
      obra = {
        id: gerarId(),
        titulo: validos.titulo,
        autor: validos.autor,
        categoria: validos.categoria,
        descricao: validos.descricao,
        imagemUrl: validos.imagemUrl,
        cadastradaEm: agora,
      };
      this._obras.update((lista) => [...lista, obra]);
    }

    const exemplar = this.criarExemplar(obra.id, validos.estado, 'cadastro', validos.observacao, agora);
    this.salvar();

    return ok(
      existente
        ? `Novo exemplar ${exemplar.codigo} adicionado à obra "${obra.titulo}", que já estava cadastrada.`
        : `Livro cadastrado: "${obra.titulo}" (exemplar ${exemplar.codigo}).`,
    );
  }

  // Edita a obra (dados válidos para todos os seus exemplares) e o estado de
  // conservação/observação do exemplar escolhido.
  editarLivro(exemplarId: string, dados: DadosLivro): ResultadoOperacao {
    this.sincronizar();
    const negado = this.exigirAdministrador();
    if (negado) {
      return negado;
    }
    const exemplar = this.buscarExemplar(exemplarId);
    const obra = exemplar ? this.buscarObra(exemplar.obraId) : undefined;
    if (!exemplar || !obra) {
      return erro('Exemplar não encontrado. Ele pode ter sido removido em outra aba.');
    }
    const validos = this.validarDadosLivro(dados);
    if (typeof validos === 'string') {
      return erro(validos);
    }
    const outra = this._obras().find(
      (o) => o.id !== obra.id && chaveObra(o.titulo, o.autor) === chaveObra(validos.titulo, validos.autor),
    );
    if (outra) {
      return erro(`Já existe outra obra chamada "${outra.titulo}" de ${outra.autor}. Revise o título ou o autor.`);
    }

    const obraAtualizada: Obra = {
      ...obra,
      titulo: validos.titulo,
      autor: validos.autor,
      categoria: validos.categoria,
      descricao: validos.descricao,
      imagemUrl: validos.imagemUrl,
    };
    this._obras.update((lista) => lista.map((o) => (o.id === obra.id ? obraAtualizada : o)));
    this._exemplares.update((lista) =>
      lista.map((e) => (e.id === exemplar.id ? { ...e, estado: validos.estado, observacao: validos.observacao } : e)),
    );

    this._solicitacoes.update((lista) =>
      lista.map((s) => {
        if (!STATUS_ATIVOS.includes(s.status) || s.obraId !== obra.id) {
          return s;
        }
        const alvo = this.buscarExemplar(s.exemplarId);
        return alvo ? { ...s, livroDesejado: this.resumir(obraAtualizada, alvo) } : s;
      }),
    );

    this.salvar();
    return ok(`Livro atualizado: "${obraAtualizada.titulo}" (exemplar ${exemplar.codigo}).`);
  }

  // Remove um exemplar. Não é permitido remover exemplares reservados ou com
  // solicitações em andamento. O histórico é preservado, pois as solicitações
  // e transações guardam uma cópia dos dados do livro.
  removerExemplar(exemplarId: string): ResultadoOperacao {
    this.sincronizar();
    const negado = this.exigirAdministrador();
    if (negado) {
      return negado;
    }
    const exemplar = this.buscarExemplar(exemplarId);
    if (!exemplar) {
      return erro('Exemplar não encontrado. Ele pode ter sido removido em outra aba.');
    }
    const ativas = this._solicitacoes().filter((s) => s.exemplarId === exemplarId && STATUS_ATIVOS.includes(s.status));
    if (exemplar.disponibilidade === 'reservado' || ativas.length > 0) {
      return erro(
        `O exemplar ${exemplar.codigo} não pode ser removido: há ${ativas.length || 1} solicitação(ões) em andamento. Recuse, cancele ou conclua antes.`,
      );
    }

    const obra = this.buscarObra(exemplar.obraId);
    this._exemplares.update((lista) => lista.filter((e) => e.id !== exemplarId));
    const restantes = this._exemplares().some((e) => e.obraId === exemplar.obraId);
    if (!restantes) {
      this._obras.update((lista) => lista.filter((o) => o.id !== exemplar.obraId));
    }
    this.salvar();
    return ok(`Exemplar ${exemplar.codigo} de "${obra?.titulo ?? 'obra removida'}" removido.`);
  }

  aceitar(solicitacaoId: string): ResultadoOperacao {
    this.sincronizar();
    const negado = this.exigirAdministrador();
    if (negado) {
      return negado;
    }
    const s = this._solicitacoes().find((x) => x.id === solicitacaoId);
    if (!s || s.status !== 'pendente') {
      return erro(this.mensagemStatusInvalido(s, 'aceita'));
    }
    const exemplar = this.buscarExemplar(s.exemplarId);
    if (!exemplar) {
      return erro('O exemplar desta solicitação não existe mais. Recuse a solicitação.');
    }
    if (exemplar.disponibilidade !== 'disponivel') {
      return erro(
        `O exemplar ${exemplar.codigo} está ${ROTULOS_DISPONIBILIDADE[exemplar.disponibilidade].toLowerCase()}. Recuse esta solicitação.`,
      );
    }

    this._exemplares.update((lista) =>
      lista.map((e) => (e.id === exemplar.id ? { ...e, disponibilidade: 'reservado' } : e)),
    );
    this.mudarStatus(s.id, 'aceita', ADMINISTRADOR.nome);

    const concorrentes = this._solicitacoes().filter(
      (x) => x.id !== s.id && x.exemplarId === exemplar.id && x.status === 'pendente',
    );
    for (const c of concorrentes) {
      this.mudarStatus(c.id, 'recusada', 'Sistema', 'Exemplar reservado para outra solicitação.');
    }

    this.salvar();
    const cliente = this.nomeCliente(s.clienteId);
    return ok(
      `Solicitação aceita: exemplar ${exemplar.codigo} reservado para ${cliente}.` +
        (concorrentes.length > 0
          ? ` ${concorrentes.length} solicitação(ões) concorrente(s) para o mesmo exemplar foram recusadas automaticamente.`
          : ''),
    );
  }

  // Recusa uma solicitação pendente. A disponibilidade não é alterada.
  recusar(solicitacaoId: string, justificativa = ''): ResultadoOperacao {
    this.sincronizar();
    const negado = this.exigirAdministrador();
    if (negado) {
      return negado;
    }
    const s = this._solicitacoes().find((x) => x.id === solicitacaoId);
    if (!s || s.status !== 'pendente') {
      return erro(this.mensagemStatusInvalido(s, 'recusada'));
    }
    this.mudarStatus(s.id, 'recusada', ADMINISTRADOR.nome, limparTexto(justificativa, 300) || undefined);
    this.salvar();
    return ok(`Solicitação de ${this.nomeCliente(s.clienteId)} recusada.`);
  }

  cancelarPeloAdministrador(solicitacaoId: string, justificativa = ''): ResultadoOperacao {
    this.sincronizar();
    const negado = this.exigirAdministrador();
    if (negado) {
      return negado;
    }
    const s = this._solicitacoes().find((x) => x.id === solicitacaoId);
    if (!s || !STATUS_ATIVOS.includes(s.status)) {
      return erro(this.mensagemStatusInvalido(s, 'cancelada'));
    }
    const eraAceita = s.status === 'aceita';
    this.mudarStatus(s.id, 'cancelada', ADMINISTRADOR.nome, limparTexto(justificativa, 300) || 'Cancelada pelo administrador.');

    let liberado = '';
    if (eraAceita) {
      const outraReserva = this._solicitacoes().some(
        (x) => x.id !== s.id && x.exemplarId === s.exemplarId && x.status === 'aceita',
      );
      const exemplar = this.buscarExemplar(s.exemplarId);
      if (exemplar && exemplar.disponibilidade === 'reservado' && !outraReserva) {
        this._exemplares.update((lista) =>
          lista.map((e) => (e.id === exemplar.id ? { ...e, disponibilidade: 'disponivel' } : e)),
        );
        liberado = ` O exemplar ${exemplar.codigo} voltou a ficar disponível.`;
      }
    }
    this.salvar();
    return ok(`Solicitação de ${this.nomeCliente(s.clienteId)} cancelada.${liberado}`);
  }

  concluir(solicitacaoId: string): ResultadoOperacao {
    this.sincronizar();
    const negado = this.exigirAdministrador();
    if (negado) {
      return negado;
    }
    const s = this._solicitacoes().find((x) => x.id === solicitacaoId);
    if (!s || s.status !== 'aceita') {
      return erro(this.mensagemStatusInvalido(s, 'concluida'));
    }
    const exemplar = this.buscarExemplar(s.exemplarId);
    const obra = exemplar ? this.buscarObra(exemplar.obraId) : undefined;
    if (!exemplar || !obra || exemplar.disponibilidade !== 'reservado') {
      return erro('O exemplar desta solicitação não está reservado. Verifique a solicitação antes de concluir.');
    }

    const agora = new Date().toISOString();
    const cliente = this.nomeCliente(s.clienteId);

    // 1. O exemplar entregue sai da biblioteca.
    this._exemplares.update((lista) =>
      lista.map((e) => (e.id === exemplar.id ? { ...e, disponibilidade: 'indisponivel', saidaEm: agora } : e)),
    );

    // 2. Na troca, o livro oferecido entra como novo exemplar disponível.
    let recebido: Exemplar | undefined;
    if (s.tipo === 'troca' && s.livroOferecido) {
      const oferecido = s.livroOferecido;
      let obraRecebida = this._obras().find((o) => chaveObra(o.titulo, o.autor) === chaveObra(oferecido.titulo, oferecido.autor));
      if (!obraRecebida) {
        obraRecebida = {
          id: gerarId(),
          titulo: oferecido.titulo,
          autor: oferecido.autor,
          categoria: 'Sem categoria',
          descricao: '',
          imagemUrl: '',
          cadastradaEm: agora,
        };
        const nova = obraRecebida;
        this._obras.update((lista) => [...lista, nova]);
      }
      recebido = this.criarExemplar(obraRecebida.id, oferecido.estado, 'troca', `Recebido em troca de ${cliente}.`, agora);
    }

    // 3. A solicitação passa para "concluída".
    this.mudarStatus(s.id, 'concluida', ADMINISTRADOR.nome);

    // 4. Registro da transação (uma única por solicitação).
    if (!this._transacoes().some((t) => t.solicitacaoId === s.id)) {
      const transacao: Transacao = {
        id: gerarId(),
        tipo: s.tipo === 'troca' ? 'troca' : 'doacao',
        solicitacaoId: s.id,
        clienteId: s.clienteId,
        nomeDestinatario: cliente,
        exemplarId: exemplar.id,
        livroEntregue: this.resumir(obra, exemplar),
        data: agora,
        administrador: ADMINISTRADOR.nome,
      };
      if (s.livroOferecido) {
        transacao.livroRecebido = recebido ? { ...s.livroOferecido, codigo: recebido.codigo } : s.livroOferecido;
      }
      this._transacoes.update((lista) => [...lista, transacao]);
    }

    this.salvar();
    return ok(
      s.tipo === 'troca'
        ? `Troca concluída: ${exemplar.codigo} entregue a ${cliente}; "${s.livroOferecido?.titulo}" entrou na biblioteca como ${recebido?.codigo}.`
        : `Retirada concluída: ${exemplar.codigo} de "${obra.titulo}" entregue a ${cliente}.`,
    );
  }

  private inicializar(): void {
    const versao = this.armazenamento.lerNumero(CHAVES_ARMAZENAMENTO.versao);
    let estado: EstadoBiblioteca;
    let alterado = versao < VERSAO_DADOS;

    if (versao >= VERSAO_DADOS || this.armazenamento.existe(CHAVES_ARMAZENAMENTO.obras)) {
      estado = this.lerEstado();
    } else if (this.armazenamento.existe(CHAVES_ARMAZENAMENTO.livrosV1)) {
      estado = migrarDaVersao1(
        this.armazenamento.lerLista(CHAVES_ARMAZENAMENTO.livrosV1),
        this.armazenamento.lerLista(CHAVES_ARMAZENAMENTO.solicitacoes),
        this.armazenamento.lerLista(CHAVES_ARMAZENAMENTO.transacoes),
        gerarId,
      );
      alterado = true;
    } else {
      estado = this.lerEstado();
    }

    if (aplicarDemonstracao(estado, DEMONSTRACAO, gerarId, new Date().toISOString()) > 0) {
      alterado = true;
    }

    this.aplicarEstado(estado);
    if (alterado) {
      this.salvar();
      this.armazenamento.salvar(CHAVES_ARMAZENAMENTO.versao, VERSAO_DADOS);
    }
  }

  private lerEstado(): EstadoBiblioteca {
    const obras = this.armazenamento
      .lerLista<{ id: string }>(CHAVES_ARMAZENAMENTO.obras)
      .map((o) => normalizarObra(o))
      .filter((o): o is Obra => o !== null);
    const exemplares = this.armazenamento
      .lerLista<{ id: string }>(CHAVES_ARMAZENAMENTO.exemplares)
      .map((e) => normalizarExemplar(e))
      .filter((e): e is Exemplar => e !== null);
    const obraDoExemplar = (id: string) => exemplares.find((e) => e.id === id)?.obraId ?? '';
    const solicitacoes = this.armazenamento
      .lerLista<{ id: string }>(CHAVES_ARMAZENAMENTO.solicitacoes)
      .map((s) => normalizarSolicitacao(s, obraDoExemplar))
      .filter((s): s is Solicitacao => s !== null);
    const exemplarDaSolicitacao = (id: string) => solicitacoes.find((s) => s.id === id)?.exemplarId ?? '';
    const transacoes = this.armazenamento
      .lerLista<{ id: string }>(CHAVES_ARMAZENAMENTO.transacoes)
      .map((t) => normalizarTransacao(t, exemplarDaSolicitacao))
      .filter((t): t is Transacao => t !== null);

    // O contador nunca fica abaixo do maior código já usado.
    const maiorCodigo = Math.max(0, ...exemplares.map((e) => Number(e.codigo.replace(/\D/g, '')) || 0));
    return {
      obras,
      exemplares,
      solicitacoes,
      transacoes,
      contadorExemplares: Math.max(this.armazenamento.lerNumero(CHAVES_ARMAZENAMENTO.contadorExemplares), maiorCodigo),
      demoAplicadas: this.armazenamento.lerTextos(CHAVES_ARMAZENAMENTO.demonstracao),
    };
  }

  private aplicarEstado(estado: EstadoBiblioteca): void {
    this._obras.set(estado.obras);
    this._exemplares.set(estado.exemplares);
    this._solicitacoes.set(estado.solicitacoes);
    this._transacoes.set(estado.transacoes);
    this.contadorExemplares = estado.contadorExemplares;
    this.demoAplicadas = estado.demoAplicadas;
  }

  private sincronizar(): void {
    this.auth.recarregar();
    this.aplicarEstado(this.lerEstado());
  }


  private salvar(): void {
    this.armazenamento.salvar(CHAVES_ARMAZENAMENTO.obras, this._obras());
    this.armazenamento.salvar(CHAVES_ARMAZENAMENTO.exemplares, this._exemplares());
    this.armazenamento.salvar(CHAVES_ARMAZENAMENTO.solicitacoes, this._solicitacoes());
    this.armazenamento.salvar(CHAVES_ARMAZENAMENTO.transacoes, this._transacoes());
    this.armazenamento.salvar(CHAVES_ARMAZENAMENTO.contadorExemplares, this.contadorExemplares);
    this.armazenamento.salvar(CHAVES_ARMAZENAMENTO.demonstracao, this.demoAplicadas);
  }

  private exigirAdministrador(): ResultadoOperacao | null {
    return this.auth.ehAdministrador() ? null : erro('Apenas o administrador pode realizar esta operação.');
  }

  private validarNovaSolicitacao(
    exemplarId: string,
    clienteId: string,
  ): { obra: Obra; exemplar: Exemplar } | string {
    const sessao = this.auth.sessao();
    if (sessao?.perfil !== 'cliente' || sessao.clienteId !== clienteId || !this.auth.buscarCliente(clienteId)) {
      return 'Cliente não identificado. Entre novamente.';
    }
    const exemplar = this.buscarExemplar(exemplarId);
    const obra = exemplar ? this.buscarObra(exemplar.obraId) : undefined;
    if (!exemplar || !obra) {
      return 'Este exemplar não está mais na biblioteca.';
    }
    if (exemplar.disponibilidade !== 'disponivel') {
      return `O exemplar ${exemplar.codigo} está ${ROTULOS_DISPONIBILIDADE[exemplar.disponibilidade].toLowerCase()} no momento.`;
    }
    const duplicada = this._solicitacoes().some(
      (s) => s.clienteId === clienteId && s.exemplarId === exemplarId && STATUS_ATIVOS.includes(s.status),
    );
    if (duplicada) {
      return `Você já tem uma solicitação em andamento para o exemplar ${exemplar.codigo}.`;
    }
    return { obra, exemplar };
  }

  private registrarSolicitacao(
    tipo: Solicitacao['tipo'],
    clienteId: string,
    obra: Obra,
    exemplar: Exemplar,
    livroOferecido?: ResumoLivro,
  ): void {
    const agora = new Date().toISOString();
    const solicitacao: Solicitacao = {
      id: gerarId(),
      tipo,
      status: 'pendente',
      clienteId,
      exemplarId: exemplar.id,
      obraId: obra.id,
      livroDesejado: this.resumir(obra, exemplar),
      criadaEm: agora,
      atualizadaEm: agora,
      historico: [{ status: 'pendente', data: agora, responsavel: this.nomeCliente(clienteId) }],
    };
    if (livroOferecido) {
      solicitacao.livroOferecido = livroOferecido;
    }
    this._solicitacoes.update((lista) => [...lista, solicitacao]);
    this.salvar();
  }

  private mudarStatus(id: string, status: StatusSolicitacao, responsavel: string, observacao?: string): void {
    const agora = new Date().toISOString();
    const evento: EventoSolicitacao = { status, data: agora, responsavel };
    if (observacao) {
      evento.observacao = observacao;
    }
    this._solicitacoes.update((lista) =>
      lista.map((s) => {
        if (s.id !== id) {
          return s;
        }
        const atualizada: Solicitacao = { ...s, status, atualizadaEm: agora, historico: [...s.historico, evento] };
        if (observacao && (status === 'recusada' || status === 'cancelada')) {
          atualizada.justificativa = observacao;
        }
        return atualizada;
      }),
    );
  }

  private mensagemStatusInvalido(s: Solicitacao | undefined, destino: StatusSolicitacao): string {
    if (!s) {
      return 'Solicitação não encontrada.';
    }
    if (s.status === destino) {
      return `Esta solicitação já está ${ROTULOS_STATUS[destino].toLowerCase()}.`;
    }
    return `Operação não permitida: a solicitação está com o status "${ROTULOS_STATUS[s.status]}".`;
  }

  private criarExemplar(
    obraId: string,
    estado: Exemplar['estado'],
    origem: Exemplar['origem'],
    observacao: string,
    agora: string,
  ): Exemplar {
    this.contadorExemplares += 1;
    const exemplar: Exemplar = {
      id: gerarId(),
      obraId,
      codigo: codigoExemplar(this.contadorExemplares),
      estado,
      disponibilidade: 'disponivel',
      origem,
      observacao,
      cadastradoEm: agora,
    };
    this._exemplares.update((lista) => [...lista, exemplar]);
    return exemplar;
  }

  private validarDadosLivro(dados: DadosLivro): DadosLivro | string {
    const titulo = limparTexto(dados.titulo, 200);
    const autor = limparTexto(dados.autor, 200);
    const categoria = limparTexto(dados.categoria, 80);
    if (!titulo) {
      return 'Informe o título do livro.';
    }
    if (!autor) {
      return 'Informe o autor do livro.';
    }
    if (!categoria) {
      return 'Informe a categoria do livro.';
    }
    if (!ESTADOS_CONSERVACAO.includes(dados.estado)) {
      return 'Selecione o estado de conservação.';
    }
    const imagem = validarUrlImagem(dados.imagemUrl);
    if (!imagem.valida) {
      return imagem.erro ?? 'Endereço de imagem inválido.';
    }
    return {
      titulo,
      autor,
      categoria,
      descricao: dados.descricao.trim().slice(0, 1500),
      imagemUrl: imagem.url,
      estado: dados.estado,
      observacao: limparTexto(dados.observacao, 300),
    };
  }

  private nomeCliente(clienteId: string): string {
    return this.auth.buscarCliente(clienteId)?.nome ?? 'cliente não encontrado';
  }

  private resumir(obra: Obra, exemplar: Exemplar): ResumoLivro {
    return { titulo: obra.titulo, autor: obra.autor, estado: exemplar.estado, codigo: exemplar.codigo };
  }
}
