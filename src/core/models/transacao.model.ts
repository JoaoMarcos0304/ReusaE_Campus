import { ResumoLivro } from './livro.model';

export type TipoTransacao = 'doacao' | 'troca';

export interface Transacao {
  id: string;
  tipo: TipoTransacao;
  solicitacaoId: string;
  clienteId: string;
  nomeDestinatario: string;
  exemplarId: string;
  livroEntregue: ResumoLivro;
  livroRecebido?: ResumoLivro;
  data: string;
  administrador: string;
}
