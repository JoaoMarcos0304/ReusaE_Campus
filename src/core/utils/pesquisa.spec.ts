import { LivroCatalogo } from '../models/livro.model';
import { FILTROS_PADRAO, filtrarCatalogo } from './pesquisa';

function item(titulo: string, autor: string, categoria: string, disponiveis = 1): LivroCatalogo {
  return {
    obra: { id: titulo, titulo, autor, categoria, descricao: '', imagemUrl: '', cadastradaEm: '' },
    exemplares: [],
    disponiveis,
  };
}

const CATALOGO = [
  item('Dom Casmurro', 'Machado de Assis', 'Literatura brasileira'),
  item('O Cortiço', 'Aluísio Azevedo', 'Literatura brasileira', 0),
  item('A Revolução dos Bichos', 'George Orwell', 'Literatura estrangeira'),
];

describe('filtrarCatalogo', () => {
  it('sem filtros devolve tudo', () => {
    expect(filtrarCatalogo(CATALOGO, FILTROS_PADRAO)).toHaveLength(3);
  });

  it('ignora acentos e maiúsculas', () => {
    const r = filtrarCatalogo(CATALOGO, { ...FILTROS_PADRAO, termo: 'CORTICO' });
    expect(r.map((i) => i.obra.titulo)).toEqual(['O Cortiço']);
  });

  it('pesquisa apenas no campo escolhido', () => {
    expect(filtrarCatalogo(CATALOGO, { ...FILTROS_PADRAO, termo: 'machado', campo: 'titulo' })).toHaveLength(0);
    expect(filtrarCatalogo(CATALOGO, { ...FILTROS_PADRAO, termo: 'machado', campo: 'autor' })).toHaveLength(1);
  });

  it('filtra por categoria e disponibilidade', () => {
    const r = filtrarCatalogo(CATALOGO, { ...FILTROS_PADRAO, categoria: 'Literatura brasileira', somenteDisponiveis: true });
    expect(r.map((i) => i.obra.titulo)).toEqual(['Dom Casmurro']);
  });
});
