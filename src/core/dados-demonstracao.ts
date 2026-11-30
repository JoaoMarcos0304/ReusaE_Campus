import { EstadoConservacao } from './models/livro.model';

// Livros de demonstração.
//
// Cada item tem uma `chave` única. A chave é registrada em
// `reusae.demonstracao` assim que o item é adicionado, para que:
// - os exemplos não sejam duplicados a cada atualização da página;
// - um exemplo removido de propósito pelo administrador não volte sozinho.
//
// As capas ficam vazias de propósito: a capa padrão local é usada até que o
// administrador cadastre um endereço de imagem permitido.
export interface ItemDemonstracao {
  chave: string;
  obra: {
    chave: string;
    titulo: string;
    autor: string;
    categoria: string;
    descricao: string;
  };
  exemplar: {
    estado: EstadoConservacao;
    observacao: string;
  };
}

const MATEMATICA = {
  chave: 'demo-obra-matematica-dante',
  titulo: 'Matemática: Contexto e Aplicações',
  autor: 'Luiz Roberto Dante',
  categoria: 'Didático — Matemática',
  descricao:
    'Coleção didática de Matemática para o Ensino Médio, com teoria, exemplos resolvidos e exercícios contextualizados.',
};

const GRAMATICA = {
  chave: 'demo-obra-gramatica-reflexiva',
  titulo: 'Gramática Reflexiva',
  autor: 'William Cereja e Thereza Cochar',
  categoria: 'Didático — Língua Portuguesa',
  descricao:
    'Gramática da língua portuguesa com abordagem reflexiva, relacionando os conteúdos a textos e situações de uso.',
};

const DOM_CASMURRO = {
  chave: 'demo-obra-dom-casmurro',
  titulo: 'Dom Casmurro',
  autor: 'Machado de Assis',
  categoria: 'Literatura brasileira',
  descricao:
    'Romance de 1899 em que Bento Santiago, o Bentinho, narra a própria vida e o casamento com Capitu, marcado pela dúvida sobre uma possível traição.',
};

// Os três exemplos originais (versão 1 da aplicação).
export const DEMONSTRACAO_V1: ItemDemonstracao[] = [
  {
    chave: 'demo-v1-matematica',
    obra: MATEMATICA,
    exemplar: { estado: 'Bom', observacao: 'Volume 1, Ensino Médio. Algumas anotações a lápis.' },
  },
  {
    chave: 'demo-v1-gramatica',
    obra: GRAMATICA,
    exemplar: { estado: 'Ótimo', observacao: 'Sem rasuras.' },
  },
  {
    chave: 'demo-v1-dom-casmurro',
    obra: DOM_CASMURRO,
    exemplar: { estado: 'Regular', observacao: 'Leitura obrigatória do 2º ano. Capa com desgaste.' },
  },
];

// Os cinco exemplos adicionados na versão 2. "Dom Casmurro" já existia entre
// os exemplos originais: por isso ele entra como um SEGUNDO EXEMPLAR da mesma
// obra, o que também demonstra a diferença entre obra e exemplar.
export const DEMONSTRACAO_V2: ItemDemonstracao[] = [
  {
    chave: 'demo-v2-dom-casmurro',
    obra: DOM_CASMURRO,
    exemplar: { estado: 'Bom', observacao: 'Edição de bolso.' },
  },
  {
    chave: 'demo-v2-o-cortico',
    obra: {
      chave: 'demo-obra-o-cortico',
      titulo: 'O Cortiço',
      autor: 'Aluísio Azevedo',
      categoria: 'Literatura brasileira',
      descricao:
        'Romance naturalista de 1890 que retrata a vida coletiva em um cortiço do Rio de Janeiro do século XIX, explorado pelo comerciante português João Romão.',
    },
    exemplar: { estado: 'Bom', observacao: '' },
  },
  {
    chave: 'demo-v2-memorias-postumas',
    obra: {
      chave: 'demo-obra-memorias-postumas',
      titulo: 'Memórias Póstumas de Brás Cubas',
      autor: 'Machado de Assis',
      categoria: 'Literatura brasileira',
      descricao:
        'Narrado por um "defunto autor", o romance de 1881 revisita com ironia a vida de Brás Cubas e é considerado o marco inicial do Realismo no Brasil.',
    },
    exemplar: { estado: 'Ótimo', observacao: '' },
  },
  {
    chave: 'demo-v2-pequeno-principe',
    obra: {
      chave: 'demo-obra-pequeno-principe',
      titulo: 'O Pequeno Príncipe',
      autor: 'Antoine de Saint-Exupéry',
      categoria: 'Literatura estrangeira',
      descricao:
        'Um aviador perdido no deserto do Saara conhece um pequeno príncipe vindo de outro planeta, em uma fábula de 1943 sobre amizade, afeto e o olhar das crianças sobre o mundo.',
    },
    exemplar: { estado: 'Novo', observacao: '' },
  },
  {
    chave: 'demo-v2-revolucao-dos-bichos',
    obra: {
      chave: 'demo-obra-revolucao-dos-bichos',
      titulo: 'A Revolução dos Bichos',
      autor: 'George Orwell',
      categoria: 'Literatura estrangeira',
      descricao:
        'Fábula de 1945 em que os animais de uma granja expulsam o fazendeiro e passam a governar a si mesmos, até que os porcos concentram o poder. Uma alegoria sobre o autoritarismo.',
    },
    exemplar: { estado: 'Bom', observacao: '' },
  },
];

export const DEMONSTRACAO: ItemDemonstracao[] = [...DEMONSTRACAO_V1, ...DEMONSTRACAO_V2];
