// Estados de conservação aceitos pela plataforma.
export const ESTADOS_CONSERVACAO = ['Novo', 'Ótimo', 'Bom', 'Regular'] as const;

export type EstadoConservacao = (typeof ESTADOS_CONSERVACAO)[number];

// Disponibilidade de um exemplar físico:
// - disponivel: pode ser solicitado;
// - reservado: uma solicitação foi aceita e aguarda a retirada;
// - indisponivel: o exemplar já saiu da biblioteca (operação concluída).
export type Disponibilidade = 'disponivel' | 'reservado' | 'indisponivel';

export const ROTULOS_DISPONIBILIDADE: Record<Disponibilidade, string> = {
  disponivel: 'Disponível',
  reservado: 'Reservado',
  indisponivel: 'Indisponível',
};

// Obra: o título e suas informações bibliográficas. Uma obra pode ter vários
// exemplares físicos, cada um com estado e disponibilidade próprios.
export interface Obra {
  id: string;
  titulo: string;
  autor: string;
  categoria: string;
  descricao: string;
  // Endereço HTTPS de uma imagem de capa. Vazio = capa padrão.
  imagemUrl: string;
  cadastradaEm: string;
  // Presente apenas nas obras criadas pelos dados de demonstração.
  demoChave?: string;
}

// Exemplar: uma unidade física específica de uma obra.
export interface Exemplar {
  id: string;
  obraId: string;
  // Identificação legível do exemplar (ex.: EX-0007).
  codigo: string;
  estado: EstadoConservacao;
  disponibilidade: Disponibilidade;
  origem: 'cadastro' | 'troca' | 'demonstracao';
  // Observações sobre esta unidade (anotações, desgaste, volume etc.).
  observacao: string;
  cadastradoEm: string;
  // Data em que o exemplar saiu da biblioteca (operação concluída).
  saidaEm?: string;
  // Presente apenas nos exemplares criados pelos dados de demonstração.
  demoChave?: string;
}

export interface DadosLivro {
  titulo: string;
  autor: string;
  categoria: string;
  descricao: string;
  imagemUrl: string;
  estado: EstadoConservacao;
  observacao: string;
}

export interface ResumoLivro {
  titulo: string;
  autor: string;
  estado: EstadoConservacao;
  codigo?: string;
}

export interface LivroCatalogo {
  obra: Obra;
  exemplares: Exemplar[];
  disponiveis: number;
}
