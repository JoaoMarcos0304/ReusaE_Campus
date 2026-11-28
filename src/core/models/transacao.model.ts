import { ResumoLivro } from './livro.model';

export type TipoTransacao = 'doacao' | 'troca';

/**
 * Operação concluída (histórico).
 *
 * O histórico é independente da lista atual de livros: ele guarda uma cópia
 * dos dados dos livros e do nome do destinatário no momento da operação.
 * Assim, remover ou editar um livro depois não altera o que foi registrado.
 */
export interface Transacao {
  id: string;
  tipo: TipoTransacao;
  /** Solicitação que originou esta transação. */
  solicitacaoId: string;
  clienteId: string;
  nomeDestinatario: string;
  /** Livro que saiu da biblioteca e foi entregue ao cliente. */
  livroEntregue: ResumoLivro;
  /** Livro que o cliente entregou à biblioteca (somente em trocas). */
  livroRecebido?: ResumoLivro;
  data: string;
}
