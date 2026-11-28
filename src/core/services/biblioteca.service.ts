import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { PARAMETROS_SUSTENTABILIDADE } from '../constantes';
import { DadosLivro, ESTADOS_CONSERVACAO, Livro, ResumoLivro } from '../models/livro.model';
import { DadosTroca, Solicitacao } from '../models/solicitacao.model';
import { Transacao } from '../models/transacao.model';
import { ArmazenamentoService, CHAVES_ARMAZENAMENTO, gerarId } from './armazenamento.service';
import { AuthService } from './auth.service';

/** Resultado das operações, usado pelas telas para exibir mensagens. */
export interface ResultadoOperacao {
  sucesso: boolean;
  mensagem: string;
}

/** Indicadores exibidos na página de Resultados. */
export interface IndicadoresSustentabilidade {
  livrosDoados: number;
  trocasRealizadas: number;
  livrosReaproveitados: number;
  papelReutilizadoKg: number;
  arvoresPoupadas: number;
}

/**
 * Livros usados apenas na primeira execução, para que a biblioteca não
 * comece vazia. Depois disso, tudo vem do localStorage.
 */
const LIVROS_DEMONSTRACAO: DadosLivro[] = [
  {
    titulo: 'Matemática: Contexto e Aplicações',
    autor: 'Luiz Roberto Dante',
    estado: 'Bom',
    descricao: 'Volume 1, Ensino Médio. Algumas anotações a lápis.',
  },
  {
    titulo: 'Gramática Reflexiva',
    autor: 'William Cereja e Thereza Cochar',
    estado: 'Ótimo',
    descricao: 'Sem rasuras.',
  },
  {
    titulo: 'Dom Casmurro',
    autor: 'Machado de Assis',
    estado: 'Regular',
    descricao: 'Leitura obrigatória do 2º ano. Capa com desgaste.',
  },
];

/**
 * Service central da biblioteca: livros disponíveis, solicitações dos
 * clientes e histórico de transações concluídas.
 *
 * Os dados ficam em signals. As telas leem esses signals e são atualizadas
 * automaticamente sempre que algum valor muda.
 */
@Injectable({ providedIn: 'root' })
export class BibliotecaService {
  private readonly armazenamento = inject(ArmazenamentoService);
  private readonly auth = inject(AuthService);

  /*
   * CARREGAMENTO INICIAL
   * O Angular cria este service uma única vez, quando ele é usado pela
   * primeira vez. Nesse momento, cada signal é preenchido com a lista
   * salva no localStorage. Se o JSON estiver inválido, o
   * ArmazenamentoService devolve uma lista vazia em vez de gerar um erro.
   */
  private readonly _livros = signal<Livro[]>(this.carregarLivros());
  private readonly _solicitacoes = signal<Solicitacao[]>(
    this.armazenamento.lerLista<Solicitacao>(CHAVES_ARMAZENAMENTO.solicitacoes),
  );
  private readonly _transacoes = signal<Transacao[]>(
    this.armazenamento.lerLista<Transacao>(CHAVES_ARMAZENAMENTO.transacoes),
  );

  /** Livros disponíveis para troca ou retirada. */
  readonly livros = this._livros.asReadonly();

  /** Todas as solicitações, das mais recentes para as mais antigas. */
  readonly solicitacoes = computed(() =>
    [...this._solicitacoes()].sort((a, b) => b.criadaEm.localeCompare(a.criadaEm)),
  );

  readonly solicitacoesPendentes = computed(() =>
    this.solicitacoes().filter((s) => s.status === 'pendente'),
  );

  /** Histórico de transações concluídas, das mais recentes para as mais antigas. */
  readonly transacoes = computed(() =>
    [...this._transacoes()].sort((a, b) => b.data.localeCompare(a.data)),
  );

  /**
   * Indicadores da página de Resultados.
   * São calculados SOMENTE a partir do histórico de transações confirmadas;
   * solicitações pendentes ou recusadas nunca entram nesta conta.
   * Por ser um `computed`, o valor é recalculado sozinho sempre que uma nova
   * transação é registrada.
   */
  readonly indicadores = computed<IndicadoresSustentabilidade>(() => {
    const transacoes = this._transacoes();
    const livrosDoados = transacoes.filter((t) => t.tipo === 'doacao').length;
    const trocasRealizadas = transacoes.filter((t) => t.tipo === 'troca').length;

    // Premissa: cada transação entrega exatamente um livro da biblioteca a
    // um cliente, ou seja, um livro efetivamente reaproveitado. O livro
    // recebido em uma troca só será contado quando for entregue a alguém,
    // para não contar o mesmo livro duas vezes.
    const livrosReaproveitados = livrosDoados + trocasRealizadas;
    const papelReutilizadoKg = livrosReaproveitados * PARAMETROS_SUSTENTABILIDADE.pesoMedioLivroKg;
    const arvoresPoupadas = papelReutilizadoKg / PARAMETROS_SUSTENTABILIDADE.papelPorArvoreKg;

    return { livrosDoados, trocasRealizadas, livrosReaproveitados, papelReutilizadoKg, arvoresPoupadas };
  });

  constructor() {
    /*
     * Sincronização entre abas: se o administrador confirmar uma operação em
     * outra aba, o navegador dispara o evento "storage" nesta aba. Recarregamos
     * as listas para que a página de Resultados, por exemplo, se atualize
     * sem precisar recarregar a página.
     */
    if (isPlatformBrowser(inject(PLATFORM_ID))) {
      window.addEventListener('storage', (evento) => {
        if (evento.key?.startsWith('reusae.')) {
          this.recarregar();
        }
      });
    }
  }

  // ---------------------------------------------------------------------
  // Livros (administrador)
  // ---------------------------------------------------------------------

  adicionarLivro(dados: DadosLivro): ResultadoOperacao {
    const erro = this.validarDadosLivro(dados);
    if (erro) {
      return { sucesso: false, mensagem: erro };
    }

    const livro = this.criarLivro(dados, 'cadastro');
    this._livros.update((lista) => [...lista, livro]);
    this.salvarLivros();

    return { sucesso: true, mensagem: `"${livro.titulo}" foi adicionado à biblioteca.` };
  }

  editarLivro(id: string, dados: DadosLivro): ResultadoOperacao {
    const erro = this.validarDadosLivro(dados);
    if (erro) {
      return { sucesso: false, mensagem: erro };
    }
    if (!this.buscarLivro(id)) {
      return { sucesso: false, mensagem: 'Livro não encontrado.' };
    }

    const novosDados = this.normalizarDadosLivro(dados);
    this._livros.update((lista) => lista.map((l) => (l.id === id ? { ...l, ...novosDados } : l)));

    // As solicitações pendentes guardam uma cópia do livro desejado; ela é
    // atualizada para que o administrador veja os dados corrigidos.
    this._solicitacoes.update((lista) =>
      lista.map((s) =>
        s.status === 'pendente' && s.livroDesejadoId === id
          ? { ...s, livroDesejado: this.resumir(novosDados) }
          : s,
      ),
    );

    this.salvarLivros();
    this.salvarSolicitacoes();
    return { sucesso: true, mensagem: 'Livro atualizado com sucesso.' };
  }

  /**
   * Remove o livro da lista de disponíveis.
   * As solicitações pendentes desse livro deixam de poder ser atendidas e,
   * por isso, são recusadas automaticamente (o registro continua salvo).
   */
  removerLivro(id: string): ResultadoOperacao {
    const livro = this.buscarLivro(id);
    if (!livro) {
      return { sucesso: false, mensagem: 'Livro não encontrado.' };
    }

    this._livros.update((lista) => lista.filter((l) => l.id !== id));
    this.recusarPendentesDoLivro(id, 'Livro removido da biblioteca pelo administrador.');

    this.salvarLivros();
    this.salvarSolicitacoes();
    return { sucesso: true, mensagem: `"${livro.titulo}" foi removido da biblioteca.` };
  }

  buscarLivro(id: string): Livro | undefined {
    return this._livros().find((l) => l.id === id);
  }

  // ---------------------------------------------------------------------
  // Solicitações (cliente)
  // ---------------------------------------------------------------------

  /** Botão "Quero este": cria uma solicitação de retirada pendente. */
  solicitarRetirada(livroId: string, clienteId: string): ResultadoOperacao {
    const livro = this.buscarLivro(livroId);
    if (!livro) {
      return { sucesso: false, mensagem: 'Este livro não está mais disponível.' };
    }
    if (!this.auth.buscarCliente(clienteId)) {
      return { sucesso: false, mensagem: 'Cliente não identificado. Entre novamente.' };
    }
    if (this.possuiPendente(clienteId, livroId)) {
      return { sucesso: false, mensagem: 'Você já possui uma solicitação pendente para este livro.' };
    }

    this.registrarSolicitacao({
      id: gerarId(),
      tipo: 'retirada',
      status: 'pendente',
      clienteId,
      livroDesejadoId: livro.id,
      livroDesejado: this.resumir(livro),
      criadaEm: new Date().toISOString(),
    });

    return {
      sucesso: true,
      mensagem: `Solicitação de retirada de "${livro.titulo}" enviada. Aguarde a confirmação do administrador.`,
    };
  }

  /** Formulário "Solicitar troca": cria uma solicitação de troca pendente. */
  solicitarTroca(dados: DadosTroca, clienteId: string): ResultadoOperacao {
    const oferecido = dados.livroOferecido;
    if (!oferecido.titulo.trim() || !oferecido.autor.trim()) {
      return { sucesso: false, mensagem: 'Informe o título e o autor do livro que você vai oferecer.' };
    }
    if (!ESTADOS_CONSERVACAO.includes(oferecido.estado)) {
      return { sucesso: false, mensagem: 'Selecione o estado de conservação do livro oferecido.' };
    }

    const livro = this.buscarLivro(dados.livroDesejadoId);
    if (!livro) {
      return { sucesso: false, mensagem: 'Selecione um dos livros disponíveis para receber.' };
    }
    if (!this.auth.buscarCliente(clienteId)) {
      return { sucesso: false, mensagem: 'Cliente não identificado. Entre novamente.' };
    }
    if (this.possuiPendente(clienteId, livro.id)) {
      return { sucesso: false, mensagem: 'Você já possui uma solicitação pendente para este livro.' };
    }

    this.registrarSolicitacao({
      id: gerarId(),
      tipo: 'troca',
      status: 'pendente',
      clienteId,
      livroDesejadoId: livro.id,
      livroDesejado: this.resumir(livro),
      livroOferecido: {
        titulo: oferecido.titulo.trim(),
        autor: oferecido.autor.trim(),
        estado: oferecido.estado,
      },
      criadaEm: new Date().toISOString(),
    });

    return {
      sucesso: true,
      mensagem: `Solicitação de troca por "${livro.titulo}" enviada. Aguarde a confirmação do administrador.`,
    };
  }

  solicitacoesDoCliente(clienteId: string): Solicitacao[] {
    return this.solicitacoes().filter((s) => s.clienteId === clienteId);
  }

  // ---------------------------------------------------------------------
  // Análise das solicitações (administrador)
  // ---------------------------------------------------------------------

  /**
   * Confirma uma solicitação pendente.
   *
   * Retirada/doação: o livro sai da biblioteca e a doação vai para o histórico.
   * Troca: o livro desejado sai da biblioteca, o livro oferecido pelo cliente
   * entra como novo livro disponível e a troca vai para o histórico.
   *
   * Em ambos os casos, as outras solicitações pendentes do mesmo livro são
   * recusadas automaticamente, já que o livro deixou de estar disponível.
   */
  confirmarSolicitacao(id: string): ResultadoOperacao {
    const solicitacao = this._solicitacoes().find((s) => s.id === id);
    if (!solicitacao || solicitacao.status !== 'pendente') {
      return { sucesso: false, mensagem: 'Somente solicitações pendentes podem ser confirmadas.' };
    }

    const livro = this.buscarLivro(solicitacao.livroDesejadoId);
    if (!livro) {
      return { sucesso: false, mensagem: 'O livro solicitado não está mais disponível. Recuse esta solicitação.' };
    }

    const cliente = this.auth.buscarCliente(solicitacao.clienteId);
    const agora = new Date().toISOString();

    // 1. Remove o livro entregue da lista de disponíveis.
    this._livros.update((lista) => lista.filter((l) => l.id !== livro.id));

    // 2. Na troca, cadastra o livro oferecido pelo cliente como novo disponível.
    if (solicitacao.tipo === 'troca' && solicitacao.livroOferecido) {
      const recebido = this.criarLivro(
        {
          ...solicitacao.livroOferecido,
          descricao: `Recebido em troca de ${cliente?.nome ?? 'cliente'}.`,
        },
        'troca',
      );
      this._livros.update((lista) => [...lista, recebido]);
    }

    // 3. Marca a solicitação como confirmada (o registro nunca é apagado).
    this._solicitacoes.update((lista) =>
      lista.map((s) => (s.id === id ? { ...s, status: 'confirmada', respondidaEm: agora } : s)),
    );
    this.recusarPendentesDoLivro(livro.id, 'O livro foi entregue a outro cliente.');

    // 4. Registra a transação no histórico, com cópia dos dados envolvidos.
    const transacao: Transacao = {
      id: gerarId(),
      tipo: solicitacao.tipo === 'troca' ? 'troca' : 'doacao',
      solicitacaoId: solicitacao.id,
      clienteId: solicitacao.clienteId,
      nomeDestinatario: cliente?.nome ?? 'Cliente não encontrado',
      livroEntregue: this.resumir(livro),
      livroRecebido: solicitacao.tipo === 'troca' ? solicitacao.livroOferecido : undefined,
      data: agora,
    };
    this._transacoes.update((lista) => [...lista, transacao]);

    // 5. Atualiza as três listas no localStorage.
    this.salvarLivros();
    this.salvarSolicitacoes();
    this.salvarTransacoes();

    return {
      sucesso: true,
      mensagem:
        transacao.tipo === 'troca'
          ? `Troca confirmada: "${livro.titulo}" entregue e "${transacao.livroRecebido?.titulo}" adicionado à biblioteca.`
          : `Doação confirmada: "${livro.titulo}" entregue a ${transacao.nomeDestinatario}.`,
    };
  }

  /** Recusa uma solicitação. A disponibilidade dos livros não é alterada. */
  recusarSolicitacao(id: string): ResultadoOperacao {
    const solicitacao = this._solicitacoes().find((s) => s.id === id);
    if (!solicitacao || solicitacao.status !== 'pendente') {
      return { sucesso: false, mensagem: 'Somente solicitações pendentes podem ser recusadas.' };
    }

    this._solicitacoes.update((lista) =>
      lista.map((s) =>
        s.id === id ? { ...s, status: 'recusada', respondidaEm: new Date().toISOString() } : s,
      ),
    );
    this.salvarSolicitacoes();

    return { sucesso: true, mensagem: 'Solicitação recusada.' };
  }

  // ---------------------------------------------------------------------
  // Persistência
  // ---------------------------------------------------------------------

  /*
   * ATUALIZAÇÃO DO LOCALSTORAGE
   * Depois de cada operação que altera os dados (cadastro, edição, remoção,
   * nova solicitação, confirmação ou recusa), a lista inteira que mudou é
   * regravada no localStorage em formato JSON. Assim, o que está na tela e o
   * que está salvo no navegador são sempre iguais.
   */
  private salvarLivros(): void {
    this.armazenamento.salvar(CHAVES_ARMAZENAMENTO.livros, this._livros());
  }

  private salvarSolicitacoes(): void {
    this.armazenamento.salvar(CHAVES_ARMAZENAMENTO.solicitacoes, this._solicitacoes());
  }

  private salvarTransacoes(): void {
    this.armazenamento.salvar(CHAVES_ARMAZENAMENTO.transacoes, this._transacoes());
  }

  /**
   * Carrega os livros salvos.
   * Se a chave ainda não existir (primeiro acesso), a biblioteca é iniciada
   * com os livros de demonstração e já salva no localStorage. Se a chave
   * existir, mesmo que com uma lista vazia, respeitamos o que foi salvo:
   * isso significa que o administrador removeu os livros de propósito.
   */
  private carregarLivros(): Livro[] {
    if (this.armazenamento.existe(CHAVES_ARMAZENAMENTO.livros)) {
      return this.armazenamento.lerLista<Livro>(CHAVES_ARMAZENAMENTO.livros);
    }
    const demonstracao = LIVROS_DEMONSTRACAO.map((dados) => this.criarLivro(dados, 'cadastro'));
    this.armazenamento.salvar(CHAVES_ARMAZENAMENTO.livros, demonstracao);
    return demonstracao;
  }

  private recarregar(): void {
    this._livros.set(this.armazenamento.lerLista<Livro>(CHAVES_ARMAZENAMENTO.livros));
    this._solicitacoes.set(this.armazenamento.lerLista<Solicitacao>(CHAVES_ARMAZENAMENTO.solicitacoes));
    this._transacoes.set(this.armazenamento.lerLista<Transacao>(CHAVES_ARMAZENAMENTO.transacoes));
  }

  // ---------------------------------------------------------------------
  // Funções auxiliares
  // ---------------------------------------------------------------------

  private registrarSolicitacao(solicitacao: Solicitacao): void {
    this._solicitacoes.update((lista) => [...lista, solicitacao]);
    this.salvarSolicitacoes();
  }

  private possuiPendente(clienteId: string, livroId: string): boolean {
    return this._solicitacoes().some(
      (s) => s.status === 'pendente' && s.clienteId === clienteId && s.livroDesejadoId === livroId,
    );
  }

  private recusarPendentesDoLivro(livroId: string, observacao: string): void {
    const agora = new Date().toISOString();
    this._solicitacoes.update((lista) =>
      lista.map((s) =>
        s.status === 'pendente' && s.livroDesejadoId === livroId
          ? { ...s, status: 'recusada', respondidaEm: agora, observacao }
          : s,
      ),
    );
  }

  private criarLivro(dados: DadosLivro, origem: Livro['origem']): Livro {
    return {
      id: gerarId(),
      ...this.normalizarDadosLivro(dados),
      origem,
      cadastradoEm: new Date().toISOString(),
    };
  }

  private normalizarDadosLivro(dados: DadosLivro): DadosLivro {
    return {
      titulo: dados.titulo.trim(),
      autor: dados.autor.trim(),
      estado: dados.estado,
      descricao: dados.descricao.trim(),
    };
  }

  private validarDadosLivro(dados: DadosLivro): string | null {
    if (!dados.titulo.trim()) {
      return 'Informe o título do livro.';
    }
    if (!dados.autor.trim()) {
      return 'Informe o autor do livro.';
    }
    if (!ESTADOS_CONSERVACAO.includes(dados.estado)) {
      return 'Selecione o estado de conservação.';
    }
    return null;
  }

  private resumir(livro: ResumoLivro): ResumoLivro {
    return { titulo: livro.titulo, autor: livro.autor, estado: livro.estado };
  }
}
