import { Component, computed, input, output, signal } from '@angular/core';
import { Exemplar, LivroCatalogo } from '../../core/models/livro.model';
import { PerfilUsuario } from '../../core/models/usuario.model';
import { CapaLivro } from '../capa-livro/capa-livro';
import { EtiquetaStatus } from '../etiqueta-status/etiqueta-status';

const NENHUM: ReadonlySet<string> = new Set<string>();

// Card de uma obra com os seus exemplares.
// Comunicação com o componente pai:
// - recebe a obra (com exemplares) e o perfil do usuário por meio de `input()`;
// - avisa o pai, por meio de `output()`, quando o usuário clica em
//   "Quero este" (cliente) ou em "Editar"/"Remover" (administrador).
// O card não altera dados: quem executa as operações no service é o pai.

@Component({
  selector: 'app-livro-card',
  imports: [CapaLivro, EtiquetaStatus],
  templateUrl: './livro-card.html',
  styleUrl: './livro-card.css',
})

export class LivroCard {
  readonly livro = input.required<LivroCatalogo>();
  readonly perfil = input.required<PerfilUsuario>();
  // Exemplares que o cliente já solicitou (solicitação em andamento).
  readonly solicitados = input<ReadonlySet<string>>(NENHUM);
  // Exemplares com solicitações em andamento (não podem ser removidos).
  readonly bloqueados = input<ReadonlySet<string>>(NENHUM);

  readonly solicitar = output<Exemplar>();
  readonly editar = output<Exemplar>();
  readonly remover = output<Exemplar>();

  protected readonly expandido = signal(false);

  protected readonly idDetalhes = computed(() => `detalhes-${this.livro().obra.id}`);

  protected readonly resumoDisponibilidade = computed(() => {
    const { exemplares, disponiveis } = this.livro();
    if (disponiveis === 0) {
      return 'Nenhum exemplar disponível no momento';
    }
    return `${disponiveis} de ${exemplares.length} ${exemplares.length === 1 ? 'exemplar disponível' : 'exemplares disponíveis'}`;
  });

  protected alternar(): void {
    this.expandido.update((v) => !v);
  }

  protected textoBotaoCliente(exemplar: Exemplar): string {
    if (this.solicitados().has(exemplar.id)) {
      return 'Solicitado';
    }
    return exemplar.disponibilidade === 'disponivel' ? 'Quero este' : 'Indisponível';
  }
}
