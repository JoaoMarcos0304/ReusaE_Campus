/** Perfis de acesso existentes na plataforma. */
export type PerfilUsuario = 'cliente' | 'administrador';

export interface Cliente {
  id: string;
  nome: string;
  telefone: string;
  cadastradoEm: string;
}

export interface Sessao {
  perfil: PerfilUsuario;
  nome: string;
  clienteId?: string;
  iniciadaEm: string;
}
