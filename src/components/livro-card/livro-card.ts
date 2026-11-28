import { Component, input, output } from '@angular/core';
import { Livro } from '../../core/models/livro.model';
import { PerfilUsuario } from '../../core/models/usuario.model';

/**
 * Card que apresenta um livro.
 *
 * Comunicação com o componente pai:
 * - recebe o livro e o perfil do usuário por meio de `input()`;
 * - avisa o pai, por meio de `output()`, quando o usuário clica em
 *   "Quero este" (cliente) ou em "Editar"/"Remover" (administrador).
 *
 * O card não altera dados: quem executa as operações no service é o pai.
 */
@Component({
  selector: 'app-livro-card',
  templateUrl: './livro-card.html',
})
export class LivroCard {
  /** Livro a ser exibido (obrigatório). */
  readonly livro = input.required<Livro>();

  /** Perfil de quem está vendo o card; define quais botões aparecem. */
  readonly perfil = input.required<PerfilUsuario>();

  /** Indica que o cliente já tem uma solicitação pendente para este livro. */
  readonly jaSolicitado = input(false);

  readonly solicitar = output<Livro>();
  readonly editar = output<Livro>();
  readonly remover = output<Livro>();
}
