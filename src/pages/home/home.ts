import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Header } from '../../components/header/header';
import { LivroCard } from '../../components/livro-card/livro-card';
import { DadosLivro, ESTADOS_CONSERVACAO, EstadoConservacao, Livro } from '../../core/models/livro.model';
import { Solicitacao, StatusSolicitacao } from '../../core/models/solicitacao.model';
import { AuthService } from '../../core/services/auth.service';
import { BibliotecaService, ResultadoOperacao } from '../../core/services/biblioteca.service';

/** Formulário de livro do administrador (estado vazio até ser escolhido). */
interface FormularioLivro {
  titulo: string;
  autor: string;
  estado: EstadoConservacao | '';
  descricao: string;
}

/** Formulário de solicitação de troca do cliente. */
interface FormularioTroca {
  titulo: string;
  autor: string;
  estado: EstadoConservacao | '';
  livroDesejadoId: string;
}

interface Mensagem {
  tipo: 'sucesso' | 'erro';
  texto: string;
}

/**
 * Painel principal (rota /painel).
 *
 * É compartilhado pelos dois perfis: o template mostra as áreas do cliente
 * ou do administrador conforme a sessão atual. Este componente recebe os
 * eventos emitidos pelos cards de livro e chama o BibliotecaService para
 * executar cada operação.
 */
@Component({
  imports: [FormsModule, DatePipe, Header, LivroCard],
  selector: 'app-home',
  styleUrl: './home.css',
  templateUrl: './home.html',
})
export class Home {
  private readonly auth = inject(AuthService);
  private readonly biblioteca = inject(BibliotecaService);

  protected readonly estados = ESTADOS_CONSERVACAO;

  protected readonly sessao = this.auth.sessao;
  protected readonly ehAdministrador = this.auth.ehAdministrador;
  protected readonly clienteAtual = this.auth.clienteAtual;

  protected readonly livros = this.biblioteca.livros;
  protected readonly solicitacoes = this.biblioteca.solicitacoes;
  protected readonly transacoes = this.biblioteca.transacoes;

  protected readonly mensagem = signal<Mensagem | null>(null);

  /** Solicitações feitas pelo cliente conectado. */
  protected readonly minhasSolicitacoes = computed(() => {
    const cliente = this.clienteAtual();
    return cliente ? this.solicitacoes().filter((s) => s.clienteId === cliente.id) : [];
  });

  /** Ids dos livros que o cliente já pediu e ainda aguardam análise. */
  private readonly livrosJaSolicitados = computed(
    () =>
      new Set(
        this.minhasSolicitacoes()
          .filter((s) => s.status === 'pendente')
          .map((s) => s.livroDesejadoId),
      ),
  );

  // Formulários ligados ao template com [(ngModel)].
  protected formTroca: FormularioTroca = this.trocaVazia();
  protected formLivro: FormularioLivro = this.livroVazio();

  /** Id do livro em edição; `null` quando o formulário está em modo de cadastro. */
  protected readonly livroEmEdicaoId = signal<string | null>(null);

  // ---------------------------------------------------------------------
  // Cliente
  // ---------------------------------------------------------------------

  protected jaSolicitado(livro: Livro): boolean {
    return this.livrosJaSolicitados().has(livro.id);
  }

  protected solicitarTroca(): void {
    const cliente = this.clienteAtual();
    if (!cliente) {
      this.exibir({ sucesso: false, mensagem: 'Cliente não identificado. Entre novamente.' });
      return;
    }

    const resultado = this.biblioteca.solicitarTroca(
      {
        livroOferecido: {
          titulo: this.formTroca.titulo,
          autor: this.formTroca.autor,
          estado: this.formTroca.estado as EstadoConservacao,
        },
        livroDesejadoId: this.formTroca.livroDesejadoId,
      },
      cliente.id,
    );

    this.exibir(resultado);
    if (resultado.sucesso) {
      this.formTroca = this.trocaVazia();
    }
  }

  /** Recebe o evento "solicitar" emitido pelo LivroCard (botão "Quero este"). */
  protected quererLivro(livro: Livro): void {
    const cliente = this.clienteAtual();
    if (!cliente) {
      this.exibir({ sucesso: false, mensagem: 'Cliente não identificado. Entre novamente.' });
      return;
    }
    this.exibir(this.biblioteca.solicitarRetirada(livro.id, cliente.id));
  }

  // ---------------------------------------------------------------------
  // Administrador: livros
  // ---------------------------------------------------------------------

  /** Cadastra um novo livro ou salva a edição, conforme o modo do formulário. */
  protected salvarLivro(): void {
    const dados: DadosLivro = {
      titulo: this.formLivro.titulo,
      autor: this.formLivro.autor,
      estado: this.formLivro.estado as EstadoConservacao,
      descricao: this.formLivro.descricao,
    };

    const id = this.livroEmEdicaoId();
    const resultado = id ? this.biblioteca.editarLivro(id, dados) : this.biblioteca.adicionarLivro(dados);

    this.exibir(resultado);
    if (resultado.sucesso) {
      this.cancelarEdicao();
    }
  }

  /** Recebe o evento "editar" do LivroCard e carrega o livro no formulário. */
  protected editarLivro(livro: Livro): void {
    this.livroEmEdicaoId.set(livro.id);
    this.formLivro = {
      titulo: livro.titulo,
      autor: livro.autor,
      estado: livro.estado,
      descricao: livro.descricao,
    };
    this.mensagem.set(null);
  }

  protected cancelarEdicao(): void {
    this.livroEmEdicaoId.set(null);
    this.formLivro = this.livroVazio();
  }

  /** Recebe o evento "remover" do LivroCard. */
  protected removerLivro(livro: Livro): void {
    if (!confirm(`Remover "${livro.titulo}" da lista de livros disponíveis?`)) {
      return;
    }
    if (this.livroEmEdicaoId() === livro.id) {
      this.cancelarEdicao();
    }
    this.exibir(this.biblioteca.removerLivro(livro.id));
  }

  // ---------------------------------------------------------------------
  // Administrador: solicitações
  // ---------------------------------------------------------------------

  protected confirmarSolicitacao(solicitacao: Solicitacao): void {
    this.exibir(this.biblioteca.confirmarSolicitacao(solicitacao.id));
  }

  protected recusarSolicitacao(solicitacao: Solicitacao): void {
    this.exibir(this.biblioteca.recusarSolicitacao(solicitacao.id));
  }

  // ---------------------------------------------------------------------
  // Apoio ao template
  // ---------------------------------------------------------------------

  protected nomeCliente(clienteId: string): string {
    return this.auth.buscarCliente(clienteId)?.nome ?? 'Cliente não encontrado';
  }

  /** Formata o telefone salvo só com números: 11987654321 → (11) 98765-4321. */
  protected telefoneCliente(clienteId: string): string {
    const numeros = this.auth.buscarCliente(clienteId)?.telefone ?? '';
    if (numeros.length === 11) {
      return `(${numeros.slice(0, 2)}) ${numeros.slice(2, 7)}-${numeros.slice(7)}`;
    }
    if (numeros.length === 10) {
      return `(${numeros.slice(0, 2)}) ${numeros.slice(2, 6)}-${numeros.slice(6)}`;
    }
    return numeros || '—';
  }

  protected rotuloStatus(status: StatusSolicitacao): string {
    const rotulos: Record<StatusSolicitacao, string> = {
      pendente: 'Pendente',
      confirmada: 'Confirmada',
      recusada: 'Recusada',
    };
    return rotulos[status];
  }

  private exibir(resultado: ResultadoOperacao): void {
    this.mensagem.set({ tipo: resultado.sucesso ? 'sucesso' : 'erro', texto: resultado.mensagem });
  }

  private trocaVazia(): FormularioTroca {
    return { titulo: '', autor: '', estado: '', livroDesejadoId: '' };
  }

  private livroVazio(): FormularioLivro {
    return { titulo: '', autor: '', estado: '', descricao: '' };
  }
}
