import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Aviso, Mensagem } from '../../components/aviso/aviso';
import { DialogoConfirmacao, PedidoConfirmacao } from '../../components/dialogo-confirmacao/dialogo-confirmacao';
import { EtiquetaStatus } from '../../components/etiqueta-status/etiqueta-status';
import { Header } from '../../components/header/header';
import { LivroCard } from '../../components/livro-card/livro-card';
import { INSTITUICAO, ORIENTACOES } from '../../core/constantes';
import { ESTADOS_CONSERVACAO, EstadoConservacao, Exemplar } from '../../core/models/livro.model';
import { STATUS_ATIVOS, Solicitacao } from '../../core/models/solicitacao.model';
import { AuthService } from '../../core/services/auth.service';
import { BibliotecaService, ResultadoOperacao } from '../../core/services/biblioteca.service';
import { CampoPesquisa, FILTROS_PADRAO, FiltrosPesquisa, filtrarCatalogo } from '../../core/utils/pesquisa';

// Formulário de solicitação de troca do cliente.
interface FormularioTroca {
  titulo: string;
  autor: string;
  estado: EstadoConservacao | '';
  exemplarDesejadoId: string;
}

// Painel do cliente (rota /painel).
// Recebe os eventos emitidos pelos cards de livro e chama o
// BibliotecaService para executar cada operação.
@Component({
  imports: [FormsModule, DatePipe, Header, LivroCard, Aviso, EtiquetaStatus, DialogoConfirmacao],
  selector: 'app-home',
  styleUrl: './home.css',
  templateUrl: './home.html',
})

export class Home {
  private readonly auth = inject(AuthService);
  private readonly biblioteca = inject(BibliotecaService);

  protected readonly estados = ESTADOS_CONSERVACAO;
  protected readonly instituicao = INSTITUICAO;
  protected readonly orientacoes = ORIENTACOES;
  protected readonly camposPesquisa: { valor: CampoPesquisa; rotulo: string }[] = [
    { valor: 'todos', rotulo: 'Título, autor e categoria' },
    { valor: 'titulo', rotulo: 'Título' },
    { valor: 'autor', rotulo: 'Autor' },
    { valor: 'categoria', rotulo: 'Categoria' },
  ];

  protected readonly clienteAtual = this.auth.clienteAtual;
  protected readonly categorias = this.biblioteca.categorias;
  protected readonly exemplaresDisponiveis = this.biblioteca.exemplaresDisponiveis;

  protected readonly mensagem = signal<Mensagem | null>(null);
  protected readonly confirmacao = signal<PedidoConfirmacao | null>(null);
  private solicitacaoACancelar: Solicitacao | null = null;

  // Pesquisa: os filtros ficam num signal para que a lista seja recalculada
  // automaticamente a cada alteração.
  protected readonly filtros = signal<FiltrosPesquisa>({ ...FILTROS_PADRAO });
  protected readonly resultados = computed(() => filtrarCatalogo(this.biblioteca.catalogo(), this.filtros()));
  protected readonly totalObras = computed(() => this.biblioteca.catalogo().length);

  // Solicitações feitas pelo cliente conectado.
  protected readonly minhasSolicitacoes = computed(() => {
    const cliente = this.clienteAtual();
    return cliente ? this.biblioteca.solicitacoes().filter((s) => s.clienteId === cliente.id) : [];
  });

  // Solicitações aceitas: geram o aviso de retirada no topo do painel.
  protected readonly aceitas = computed(() => this.minhasSolicitacoes().filter((s) => s.status === 'aceita'));
  protected readonly algumaTrocaAceita = computed(() => this.aceitas().some((s) => s.tipo === 'troca'));
  protected readonly instituicaoConfigurada = !!(INSTITUICAO.endereco && INSTITUICAO.horarioFuncionamento);

  // Exemplares com solicitação em andamento deste cliente.
  protected readonly solicitados = computed(
    () =>
      new Set(
        this.minhasSolicitacoes()
          .filter((s) => STATUS_ATIVOS.includes(s.status))
          .map((s) => s.exemplarId),
      ),
  );

  protected formTroca: FormularioTroca = this.trocaVazia();

  protected alterarFiltro<K extends keyof FiltrosPesquisa>(campo: K, valor: FiltrosPesquisa[K]): void {
    this.filtros.update((f) => ({ ...f, [campo]: valor }));
  }

  protected limparFiltros(): void {
    this.filtros.set({ ...FILTROS_PADRAO });
  }

  protected solicitarTroca(): void {
    const cliente = this.clienteAtual();
    if (!cliente) {
      this.exibir({ sucesso: false, mensagem: 'Cliente não identificado. Entre novamente.' });
      return;
    }
    if (!this.formTroca.estado) {
      this.exibir({ sucesso: false, mensagem: 'Selecione o estado de conservação do livro oferecido.' });
      return;
    }
    const resultado = this.biblioteca.solicitarTroca(
      {
        titulo: this.formTroca.titulo,
        autor: this.formTroca.autor,
        estado: this.formTroca.estado,
        exemplarDesejadoId: this.formTroca.exemplarDesejadoId,
      },
      cliente.id,
    );
    this.exibir(resultado);
    if (resultado.sucesso) {
      this.formTroca = this.trocaVazia();
    }
  }

  // Recebe o evento "solicitar" emitido pelo LivroCard (botão "Quero este").
  protected quererLivro(exemplar: Exemplar): void {
    const cliente = this.clienteAtual();
    if (!cliente) {
      this.exibir({ sucesso: false, mensagem: 'Cliente não identificado. Entre novamente.' });
      return;
    }
    this.exibir(this.biblioteca.solicitarRetirada(exemplar.id, cliente.id));
  }

  protected pedirCancelamento(solicitacao: Solicitacao): void {
    this.solicitacaoACancelar = solicitacao;
    this.confirmacao.set({
      titulo: 'Cancelar solicitação',
      mensagem: `Deseja cancelar a solicitação de "${solicitacao.livroDesejado.titulo}"? O registro continuará no seu histórico.`,
      textoConfirmar: 'Cancelar solicitação',
      perigo: true,
    });
  }

  protected confirmarCancelamento(): void {
    const s = this.solicitacaoACancelar;
    const cliente = this.clienteAtual();
    this.fecharConfirmacao();
    if (s && cliente) {
      this.exibir(this.biblioteca.cancelarPeloCliente(s.id, cliente.id));
    }
  }

  protected fecharConfirmacao(): void {
    this.confirmacao.set(null);
    this.solicitacaoACancelar = null;
  }

  private exibir(resultado: ResultadoOperacao): void {
    this.mensagem.set({ tipo: resultado.sucesso ? 'sucesso' : 'erro', texto: resultado.mensagem });
  }

  private trocaVazia(): FormularioTroca {
    return { titulo: '', autor: '', estado: '', exemplarDesejadoId: '' };
  }
}
