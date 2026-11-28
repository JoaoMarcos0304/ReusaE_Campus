/** Perfis de acesso existentes na plataforma. */
export type PerfilUsuario = 'cliente' | 'administrador';

/**
 * Cliente (aluno) cadastrado na plataforma.
 * Os clientes ficam salvos no localStorage e nunca são apagados, para que
 * as solicitações antigas continuem apontando para alguém válido.
 */
export interface Cliente {
  id: string;
  nome: string;
  telefone: string;
  /** Data de cadastro em formato ISO (ex.: 2026-11-28T14:30:00.000Z). */
  cadastradoEm: string;
}

/**
 * Sessão atual: indica quem está conectado e com qual perfil.
 * Para o administrador não existe cadastro, então `clienteId` fica vazio.
 */
export interface Sessao {
  perfil: PerfilUsuario;
  nome: string;
  clienteId?: string;
  iniciadaEm: string;
}
