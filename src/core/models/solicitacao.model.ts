import { EstadoConservacao, ResumoLivro } from './livro.model';

// Tipo de solicitação:
// - 'retirada': o cliente quer receber um exemplar doado (botão "Quero este");
// - 'troca': o cliente oferece um livro dele em troca de um exemplar disponível.
export type TipoSolicitacao = 'retirada' | 'troca';

// Ciclo de vida de uma solicitação:
// pendente  → aceita (exemplar reservado) → concluida (operação realizada)
// pendente  → recusada
// pendente  → cancelada (pelo cliente ou pelo administrador)
// aceita    → cancelada (somente pelo administrador; o exemplar volta a ficar disponível)
export type StatusSolicitacao = 'pendente' | 'aceita' | 'recusada' | 'cancelada' | 'concluida';

// Status que ainda "seguram" o exemplar e bloqueiam novas ações sobre ele.
export const STATUS_ATIVOS: readonly StatusSolicitacao[] = ['pendente', 'aceita'];

export const ROTULOS_STATUS: Record<StatusSolicitacao, string> = {
  pendente: 'Pendente',
  aceita: 'Aceita',
  recusada: 'Recusada',
  cancelada: 'Cancelada',
  concluida: 'Concluída',
};

// Registro de cada mudança de status (histórico da própria solicitação).
export interface EventoSolicitacao {
  status: StatusSolicitacao;
  data: string;
  // Quem realizou a mudança (nome do cliente ou do administrador).
  responsavel: string;
  observacao?: string;
}

// Pedido feito por um cliente e analisado pelo administrador.
export interface Solicitacao {
  id: string;
  tipo: TipoSolicitacao;
  status: StatusSolicitacao;
  // Cliente responsável. Nome e telefone são buscados no cadastro de clientes.
  clienteId: string;
  // Exemplar desejado e a obra à qual ele pertence.
  exemplarId: string;
  obraId: string;
  // Cópia dos dados do exemplar desejado, caso ele deixe de existir.
  livroDesejado: ResumoLivro;
  // Livro oferecido pelo cliente (somente em trocas).
  livroOferecido?: ResumoLivro;
  criadaEm: string;
  atualizadaEm: string;
  // Justificativa da recusa ou do cancelamento, quando informada.
  justificativa?: string;
  historico: EventoSolicitacao[];
}

// Campos do formulário de solicitação de troca preenchido pelo cliente.
export interface DadosTroca {
  titulo: string;
  autor: string;
  estado: EstadoConservacao;
  exemplarDesejadoId: string;
}
