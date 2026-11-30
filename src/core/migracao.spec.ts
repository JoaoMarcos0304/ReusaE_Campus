import { DEMONSTRACAO, DEMONSTRACAO_V1 } from './dados-demonstracao';
import { aplicarDemonstracao, migrarDaVersao1 } from './migracao';

let sequencia = 0;
const id = () => `id-${++sequencia}`;

// Dados no formato salvo pela versão 1 da aplicação.
const LIVROS_V1 = [
  {
    id: 'livro-mat',
    titulo: 'Matemática: Contexto e Aplicações',
    autor: 'Luiz Roberto Dante',
    estado: 'Bom',
    descricao: 'Volume 1, Ensino Médio. Algumas anotações a lápis.',
    origem: 'cadastro',
    cadastradoEm: '2026-11-01T10:00:00.000Z',
  },
  {
    id: 'livro-real-1',
    titulo: 'Química Geral',
    autor: 'Autora Teste',
    estado: 'Desgastado',
    descricao: 'Capa solta.',
    origem: 'cadastro',
    cadastradoEm: '2026-11-02T10:00:00.000Z',
  },
  {
    id: 'livro-real-2',
    titulo: 'química  geral',
    autor: 'Autora Teste',
    estado: 'Ótimo',
    descricao: '',
    origem: 'troca',
    cadastradoEm: '2026-11-03T10:00:00.000Z',
  },
];

const SOLICITACOES_V1 = [
  {
    id: 'sol-1',
    tipo: 'retirada',
    status: 'confirmada',
    clienteId: 'cli-1',
    livroDesejadoId: 'livro-antigo',
    livroDesejado: { titulo: 'Livro entregue', autor: 'Alguém', estado: 'Bom' },
    criadaEm: '2026-11-04T10:00:00.000Z',
    respondidaEm: '2026-11-05T10:00:00.000Z',
  },
  {
    id: 'sol-2',
    tipo: 'retirada',
    status: 'pendente',
    clienteId: 'cli-2',
    livroDesejadoId: 'livro-real-1',
    livroDesejado: { titulo: 'Química Geral', autor: 'Autora Teste', estado: 'Desgastado' },
    criadaEm: '2026-11-06T10:00:00.000Z',
  },
];

const TRANSACOES_V1 = [
  {
    id: 'tr-1',
    tipo: 'doacao',
    solicitacaoId: 'sol-1',
    clienteId: 'cli-1',
    nomeDestinatario: 'Ana',
    livroEntregue: { titulo: 'Livro entregue', autor: 'Alguém', estado: 'Bom' },
    data: '2026-11-05T10:00:00.000Z',
  },
];

describe('migrarDaVersao1', () => {
  const estado = migrarDaVersao1(LIVROS_V1, SOLICITACOES_V1, TRANSACOES_V1, id);

  it('agrupa livros de mesmo título e autor numa única obra', () => {
    expect(estado.obras).toHaveLength(2);
    expect(estado.exemplares).toHaveLength(3);
    const quimica = estado.exemplares.filter((e) => e.id.startsWith('livro-real'));
    expect(quimica[0].obraId).toBe(quimica[1].obraId);
  });

  it('preserva os identificadores dos livros como identificadores dos exemplares', () => {
    expect(estado.exemplares.map((e) => e.id)).toEqual(['livro-mat', 'livro-real-1', 'livro-real-2']);
    expect(estado.exemplares.map((e) => e.codigo)).toEqual(['EX-0001', 'EX-0002', 'EX-0003']);
  });

  it('converte "Desgastado" em "Regular" e preserva a descrição como observação', () => {
    const e = estado.exemplares.find((x) => x.id === 'livro-real-1');
    expect(e?.estado).toBe('Regular');
    expect(e?.observacao).toBe('Capa solta.');
  });

  it('marca os exemplos da versão 1 como demonstração', () => {
    const mat = estado.exemplares.find((x) => x.id === 'livro-mat');
    expect(mat?.origem).toBe('demonstracao');
    expect(mat?.demoChave).toBe('demo-v1-matematica');
    expect(estado.exemplares.find((x) => x.id === 'livro-real-1')?.demoChave).toBe(undefined);
    expect(estado.demoAplicadas).toEqual(DEMONSTRACAO_V1.map((d) => d.chave));
  });

  it('converte "confirmada" em "concluida" e reconstrói o histórico', () => {
    const s1 = estado.solicitacoes.find((s) => s.id === 'sol-1');
    expect(s1?.status).toBe('concluida');
    expect(s1?.exemplarId).toBe('livro-antigo');
    expect(s1?.historico.map((h) => h.status)).toEqual(['pendente', 'concluida']);
    const s2 = estado.solicitacoes.find((s) => s.id === 'sol-2');
    expect(s2?.status).toBe('pendente');
    expect(s2?.obraId).toBe(estado.exemplares.find((e) => e.id === 'livro-real-1')?.obraId);
  });

  it('preserva as transações, completando os campos novos', () => {
    expect(estado.transacoes).toHaveLength(1);
    expect(estado.transacoes[0].exemplarId).toBe('livro-antigo');
    expect(estado.transacoes[0].administrador).toContain('versão anterior');
  });

  it('adiciona somente os cinco novos exemplos depois da migração', () => {
    const adicionados = aplicarDemonstracao(estado, DEMONSTRACAO, id, '2026-11-28T00:00:00.000Z');
    expect(adicionados).toBe(5);
    expect(aplicarDemonstracao(estado, DEMONSTRACAO, id, '2026-11-28T00:00:00.000Z')).toBe(0);
  });
});
