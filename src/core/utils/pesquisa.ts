import { LivroCatalogo } from '../models/livro.model';
import { chaveTexto } from './texto';

export type CampoPesquisa = 'todos' | 'titulo' | 'autor' | 'categoria';

export interface FiltrosPesquisa {
  termo: string;
  campo: CampoPesquisa;
  // Categoria exata selecionada ('' = todas).
  categoria: string;
  somenteDisponiveis: boolean;
}

export const FILTROS_PADRAO: FiltrosPesquisa = {
  termo: '',
  campo: 'todos',
  categoria: '',
  somenteDisponiveis: false,
};

// Filtra o catálogo por título, autor e/ou categoria, ignorando acentos e
// maiúsculas. Todas as palavras digitadas precisam aparecer no campo escolhido.
export function filtrarCatalogo(catalogo: LivroCatalogo[], filtros: FiltrosPesquisa): LivroCatalogo[] {
  const palavras = chaveTexto(filtros.termo).split(' ').filter(Boolean);
  const categoria = chaveTexto(filtros.categoria);

  return catalogo.filter(({ obra, disponiveis }) => {
    if (filtros.somenteDisponiveis && disponiveis === 0) {
      return false;
    }
    if (categoria && chaveTexto(obra.categoria) !== categoria) {
      return false;
    }
    if (palavras.length === 0) {
      return true;
    }
    const campos = {
      titulo: obra.titulo,
      autor: obra.autor,
      categoria: obra.categoria,
      todos: `${obra.titulo} ${obra.autor} ${obra.categoria}`,
    };
    const alvo = chaveTexto(campos[filtros.campo]);
    return palavras.every((p) => alvo.includes(p));
  });
}
