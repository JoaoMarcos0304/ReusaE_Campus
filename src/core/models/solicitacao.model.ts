import { ResumoLivro } from './livro.model';

/**
 * Tipo de solicitação:
 * - 'retirada': o cliente quer retirar um livro doado (botão "Quero este");
 * - 'troca': o cliente oferece um livro dele em troca de um disponível.
 */
export type TipoSolicitacao = 'retirada' | 'troca';

export type StatusSolicitacao = 'pendente' | 'confirmada' | 'recusada';

/** Pedido feito por um cliente e analisado pelo administrador. */
export interface Solicitacao {
  id: string;
  tipo: TipoSolicitacao;
  status: StatusSolicitacao;
  /** Cliente responsável. Nome e telefone são buscados no cadastro de clientes. */
  clienteId: string;
  /** Livro da biblioteca que o cliente deseja receber. */
  livroDesejadoId: string;
  /** Cópia dos dados do livro desejado, caso ele deixe de existir na biblioteca. */
  livroDesejado: ResumoLivro;
  /** Livro oferecido pelo cliente (somente em trocas). */
  livroOferecido?: ResumoLivro;
  criadaEm: string;
  /** Data em que o administrador confirmou ou recusou. */
  respondidaEm?: string;
  /** Motivo registrado quando a solicitação é recusada automaticamente. */
  observacao?: string;
}

/** Campos do formulário de solicitação de troca preenchido pelo cliente. */
export interface DadosTroca {
  livroOferecido: ResumoLivro;
  livroDesejadoId: string;
}
