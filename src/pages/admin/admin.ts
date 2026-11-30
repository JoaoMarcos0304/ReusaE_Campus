import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Aviso, Mensagem } from '../../components/aviso/aviso';
import { DialogoConfirmacao, PedidoConfirmacao } from '../../components/dialogo-confirmacao/dialogo-confirmacao';
import { EtiquetaStatus } from '../../components/etiqueta-status/etiqueta-status';
import { EdicaoLivro, FormularioLivro } from '../../components/formulario-livro/formulario-livro';
import { Header } from '../../components/header/header';
import { LivroCard } from '../../components/livro-card/livro-card';
import { DadosLivro, Exemplar } from '../../core/models/livro.model';
import { STATUS_ATIVOS, Solicitacao, StatusSolicitacao } from '../../core/models/solicitacao.model';
import { AuthService } from '../../core/services/auth.service';
import { BibliotecaService, ResultadoOperacao } from '../../core/services/biblioteca.service';
import { FILTROS_PADRAO, filtrarCatalogo } from '../../core/utils/pesquisa';

type AcaoPendente =
  | { tipo: 'remover'; exemplar: Exemplar }
  | { tipo: 'recusar' | 'cancelar' | 'concluir'; solicitacao: Solicitacao };

type FiltroHistorico = 'todos' | Exclude<StatusSolicitacao, 'pendente'>;

// Painel administrativo (rota /admin, protegida pelo administradorGuard).
// Organiza dashboard, cadastro, livros e solicitações; as regras de negócio
// ficam no BibliotecaService.
@Component({
  selector: 'app-admin',
  imports: [FormsModule, DatePipe, NgTemplateOutlet, Header, LivroCard, Aviso, EtiquetaStatus, DialogoConfirmacao, FormularioLivro],
  templateUrl: './admin.html',
  styleUrl: './admin.css',
})

export class Admin {
  private readonly auth = inject(AuthService);
  private readonly biblioteca = inject(BibliotecaService);

  private readonly formulario = viewChild.required(FormularioLivro);
  private readonly areaFormulario = viewChild.required<ElementRef<HTMLElement>>('areaFormulario');

  protected readonly resumo = this.biblioteca.resumoAdministrativo;
  protected readonly categorias = this.biblioteca.categorias;
  protected readonly pendentes = this.biblioteca.pendentes;
  protected readonly aceitas = this.biblioteca.aceitas;
  protected readonly catalogo = this.biblioteca.catalogo;

  protected readonly mensagem = signal<Mensagem | null>(null);
  protected readonly confirmacao = signal<PedidoConfirmacao | null>(null);
  protected readonly edicao = signal<EdicaoLivro | null>(null);
  private acao: AcaoPendente | null = null;

  // Pesquisa simples na lista de livros do administrador.
  protected readonly termoLivros = signal('');
  protected readonly livrosFiltrados = computed(() =>
    filtrarCatalogo(this.catalogo(), { ...FILTROS_PADRAO, termo: this.termoLivros() }),
  );

  // Exemplares com solicitações em andamento (não podem ser removidos).
  protected readonly bloqueados = computed(
    () =>
      new Set(
        this.biblioteca
          .solicitacoes()
          .filter((s) => STATUS_ATIVOS.includes(s.status))
          .map((s) => s.exemplarId),
      ),
  );

  protected readonly filtroHistorico = signal<FiltroHistorico>('todos');
  protected readonly filtrosHistorico: { valor: FiltroHistorico; rotulo: string }[] = [
    { valor: 'todos', rotulo: 'Todos' },
    { valor: 'aceita', rotulo: 'Aceitas' },
    { valor: 'concluida', rotulo: 'Concluídas' },
    { valor: 'recusada', rotulo: 'Recusadas' },
    { valor: 'cancelada', rotulo: 'Canceladas' },
  ];
  protected readonly historico = computed(() => {
    const filtro = this.filtroHistorico();
    const lista = this.biblioteca.historico();
    return filtro === 'todos' ? lista : lista.filter((s) => s.status === filtro);
  });

  protected salvarLivro(dados: DadosLivro): void {
    const edicao = this.edicao();
    const resultado = edicao ? this.biblioteca.editarLivro(edicao.exemplarId, dados) : this.biblioteca.cadastrarLivro(dados);
    this.exibir(resultado);
    if (resultado.sucesso) {
      if (edicao) {
        this.edicao.set(null);
      } else {
        this.formulario().limpar();
      }
    }
  }

  // Recebe o evento "editar" do LivroCard e carrega o livro no formulário.
  protected editarLivro(exemplar: Exemplar): void {
    const obra = this.biblioteca.buscarObra(exemplar.obraId);
    if (!obra) {
      return;
    }
    this.edicao.set({
      exemplarId: exemplar.id,
      codigo: exemplar.codigo,
      dados: {
        titulo: obra.titulo,
        autor: obra.autor,
        categoria: obra.categoria,
        descricao: obra.descricao,
        imagemUrl: obra.imagemUrl,
        estado: exemplar.estado,
        observacao: exemplar.observacao,
      },
    });
    this.mensagem.set(null);
    const area = this.areaFormulario().nativeElement;
    area.scrollIntoView({ behavior: 'smooth', block: 'start' });
    area.focus({ preventScroll: true });
  }

  protected cancelarEdicao(): void {
    this.edicao.set(null);
  }

  // Recebe o evento "remover" do LivroCard.
  protected pedirRemocao(exemplar: Exemplar): void {
    const obra = this.biblioteca.buscarObra(exemplar.obraId);
    this.abrir(
      { tipo: 'remover', exemplar },
      {
        titulo: 'Remover exemplar',
        mensagem: `Remover o exemplar ${exemplar.codigo} de "${obra?.titulo}"? O histórico de operações anteriores será preservado.`,
        textoConfirmar: 'Remover exemplar',
        perigo: true,
      },
    );
  }

  protected aceitar(s: Solicitacao): void {
    this.exibir(this.biblioteca.aceitar(s.id));
  }

  protected pedirRecusa(s: Solicitacao): void {
    this.abrir(
      { tipo: 'recusar', solicitacao: s },
      {
        titulo: 'Recusar solicitação',
        mensagem: `Recusar a solicitação de ${this.nomeCliente(s.clienteId)} para "${s.livroDesejado.titulo}"? A disponibilidade do exemplar não será alterada.`,
        textoConfirmar: 'Recusar solicitação',
        perigo: true,
        rotuloJustificativa: 'Justificativa da recusa',
      },
    );
  }

  protected pedirCancelamento(s: Solicitacao): void {
    this.abrir(
      { tipo: 'cancelar', solicitacao: s },
      {
        titulo: 'Cancelar reserva',
        mensagem: `Cancelar a reserva de ${s.livroDesejado.codigo} para ${this.nomeCliente(s.clienteId)}? O exemplar voltará a ficar disponível.`,
        textoConfirmar: 'Cancelar reserva',
        perigo: true,
        rotuloJustificativa: 'Motivo do cancelamento',
      },
    );
  }

  protected pedirConclusao(s: Solicitacao): void {
    const troca = s.tipo === 'troca' && s.livroOferecido;
    this.abrir(
      { tipo: 'concluir', solicitacao: s },
      {
        titulo: troca ? 'Confirmar conclusão da troca' : 'Confirmar conclusão da retirada',
        mensagem: troca
          ? `Confirme que ${this.nomeCliente(s.clienteId)} retirou ${s.livroDesejado.codigo} ("${s.livroDesejado.titulo}") e entregou "${s.livroOferecido?.titulo}". O livro recebido entrará na biblioteca como um novo exemplar.`
          : `Confirme que ${this.nomeCliente(s.clienteId)} retirou ${s.livroDesejado.codigo} ("${s.livroDesejado.titulo}").`,
        textoConfirmar: 'Confirmar conclusão',
      },
    );
  }

  protected confirmarAcao(justificativa: string): void {
    const acao = this.acao;
    this.fecharConfirmacao();
    if (!acao) {
      return;
    }
    switch (acao.tipo) {
      case 'remover':
        if (this.edicao()?.exemplarId === acao.exemplar.id) {
          this.edicao.set(null);
        }
        this.exibir(this.biblioteca.removerExemplar(acao.exemplar.id));
        break;
      case 'recusar':
        this.exibir(this.biblioteca.recusar(acao.solicitacao.id, justificativa));
        break;
      case 'cancelar':
        this.exibir(this.biblioteca.cancelarPeloAdministrador(acao.solicitacao.id, justificativa));
        break;
      case 'concluir':
        this.exibir(this.biblioteca.concluir(acao.solicitacao.id));
        break;
    }
  }

  protected fecharConfirmacao(): void {
    this.confirmacao.set(null);
    this.acao = null;
  }

  protected nomeCliente(clienteId: string): string {
    return this.auth.buscarCliente(clienteId)?.nome ?? 'Cliente não encontrado';
  }

  // Formata o telefone salvo só com números: 11987654321 → (11) 98765-4321.
  protected telefoneCliente(clienteId: string): string {
    const n = this.auth.buscarCliente(clienteId)?.telefone ?? '';
    if (n.length === 11) {
      return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
    }
    if (n.length === 10) {
      return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`;
    }
    return n || '—';
  }

  // Quantas solicitações pendentes disputam o mesmo exemplar.
  protected concorrentes(s: Solicitacao): number {
    return this.pendentes().filter((p) => p.exemplarId === s.exemplarId).length - 1;
  }

  private abrir(acao: AcaoPendente, pedido: PedidoConfirmacao): void {
    this.acao = acao;
    this.confirmacao.set(pedido);
  }

  private exibir(resultado: ResultadoOperacao): void {
    this.mensagem.set({ tipo: resultado.sucesso ? 'sucesso' : 'erro', texto: resultado.mensagem });
  }
}
