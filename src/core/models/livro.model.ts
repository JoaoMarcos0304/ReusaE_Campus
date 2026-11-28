/** Estados de conservação aceitos pela plataforma. */
export const ESTADOS_CONSERVACAO = ['Novo', 'Ótimo', 'Bom', 'Regular', 'Desgastado'] as const;

export type EstadoConservacao = (typeof ESTADOS_CONSERVACAO)[number];

/** Livro disponível na biblioteca. */
export interface Livro {
  id: string;
  titulo: string;
  autor: string;
  estado: EstadoConservacao;
  descricao: string;
  /** Indica se o livro foi cadastrado pelo administrador ou recebido em uma troca. */
  origem: 'cadastro' | 'troca';
  cadastradoEm: string;
}

/** Campos preenchidos nos formulários de cadastro e edição de livros. */
export interface DadosLivro {
  titulo: string;
  autor: string;
  estado: EstadoConservacao;
  descricao: string;
}

/**
 * "Fotografia" dos dados principais de um livro.
 * É guardada nas solicitações e transações para que o registro continue
 * legível mesmo depois que o livro sair da lista de disponíveis.
 */
export interface ResumoLivro {
  titulo: string;
  autor: string;
  estado: EstadoConservacao;
}
