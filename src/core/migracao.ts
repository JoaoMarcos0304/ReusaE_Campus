// Normalização e migração dos dados salvos no localStorage.
//
// Este arquivo não depende do Angular: recebe os dados "brutos" lidos do
// navegador e devolve dados tipados e completos. Assim ele pode ser testado
// isoladamente e é fácil de entender.
//
// Versão 1 (primeira entrega): cada "livro" era ao mesmo tempo a obra e a
// unidade física; solicitações tinham os status pendente/confirmada/recusada.
// Versão 2 (atual): obras e exemplares separados, ciclo de vida completo das
// solicitações e histórico de eventos.
//
// Nenhum dado é apagado: a chave antiga `reusae.livros` é mantida como cópia
// de segurança, e os registros migrados preservam os mesmos identificadores.

import { DEMONSTRACAO_V1, ItemDemonstracao } from './dados-demonstracao';
import {
  ESTADOS_CONSERVACAO,
  EstadoConservacao,
  Exemplar,
  Obra,
  ResumoLivro,
} from './models/livro.model';
import { EventoSolicitacao, Solicitacao, StatusSolicitacao } from './models/solicitacao.model';
import { Transacao } from './models/transacao.model';
import { chaveObra, limparTexto } from './utils/texto';

export const VERSAO_DADOS = 2;

export interface EstadoBiblioteca {
  obras: Obra[];
  exemplares: Exemplar[];
  solicitacoes: Solicitacao[];
  transacoes: Transacao[];
  // Último número usado nos códigos de exemplar (EX-0001, EX-0002...).
  contadorExemplares: number;
  // Chaves dos livros de demonstração já adicionados alguma vez.
  demoAplicadas: string[];
}

type Bruto = Record<string, unknown>;

const STATUS_VALIDOS: StatusSolicitacao[] = ['pendente', 'aceita', 'recusada', 'cancelada', 'concluida'];

function texto(valor: unknown, padrao = ''): string {
  return typeof valor === 'string' ? valor : padrao;
}

function data(valor: unknown): string {
  return typeof valor === 'string' && !Number.isNaN(Date.parse(valor)) ? valor : new Date(0).toISOString();
}

// O estado "Desgastado" existia na versão 1 e foi unificado com "Regular".
export function normalizarEstado(valor: unknown): EstadoConservacao {
  if (ESTADOS_CONSERVACAO.includes(valor as EstadoConservacao)) {
    return valor as EstadoConservacao;
  }
  return valor === 'Desgastado' ? 'Regular' : 'Bom';
}

export function codigoExemplar(numero: number): string {
  return `EX-${String(numero).padStart(4, '0')}`;
}

function normalizarResumo(valor: unknown): ResumoLivro {
  const b = (typeof valor === 'object' && valor !== null ? valor : {}) as Bruto;
  const resumo: ResumoLivro = {
    titulo: limparTexto(b['titulo']) || 'Livro sem título',
    autor: limparTexto(b['autor']) || 'Autor não informado',
    estado: normalizarEstado(b['estado']),
  };
  if (typeof b['codigo'] === 'string' && b['codigo']) {
    resumo.codigo = b['codigo'];
  }
  return resumo;
}

export function normalizarObra(b: Bruto): Obra | null {
  const titulo = limparTexto(b['titulo']);
  if (typeof b['id'] !== 'string' || !titulo) {
    return null;
  }
  const obra: Obra = {
    id: b['id'],
    titulo,
    autor: limparTexto(b['autor']) || 'Autor não informado',
    categoria: limparTexto(b['categoria']) || 'Sem categoria',
    descricao: texto(b['descricao']).trim(),
    imagemUrl: texto(b['imagemUrl']).trim(),
    cadastradaEm: data(b['cadastradaEm']),
  };
  if (typeof b['demoChave'] === 'string') {
    obra.demoChave = b['demoChave'];
  }
  return obra;
}

export function normalizarExemplar(b: Bruto): Exemplar | null {
  if (typeof b['id'] !== 'string' || typeof b['obraId'] !== 'string') {
    return null;
  }
  const disponibilidade = ['disponivel', 'reservado', 'indisponivel'].includes(b['disponibilidade'] as string)
    ? (b['disponibilidade'] as Exemplar['disponibilidade'])
    : 'disponivel';
  const origem = ['cadastro', 'troca', 'demonstracao'].includes(b['origem'] as string)
    ? (b['origem'] as Exemplar['origem'])
    : 'cadastro';
  const exemplar: Exemplar = {
    id: b['id'],
    obraId: b['obraId'],
    codigo: texto(b['codigo']) || 'EX-????',
    estado: normalizarEstado(b['estado']),
    disponibilidade,
    origem,
    observacao: texto(b['observacao']).trim(),
    cadastradoEm: data(b['cadastradoEm']),
  };
  if (typeof b['saidaEm'] === 'string') {
    exemplar.saidaEm = b['saidaEm'];
  }
  if (typeof b['demoChave'] === 'string') {
    exemplar.demoChave = b['demoChave'];
  }
  return exemplar;
}

// Aceita tanto solicitações da versão 2 quanto da versão 1.
export function normalizarSolicitacao(b: Bruto, obraDoExemplar: (id: string) => string): Solicitacao | null {
  const exemplarId = texto(b['exemplarId']) || texto(b['livroDesejadoId']);
  if (typeof b['id'] !== 'string' || typeof b['clienteId'] !== 'string' || !exemplarId) {
    return null;
  }

  // Versão 1: "confirmada" significava que a operação já tinha sido realizada.
  const statusBruto = b['status'] === 'confirmada' ? 'concluida' : b['status'];
  const status: StatusSolicitacao = STATUS_VALIDOS.includes(statusBruto as StatusSolicitacao)
    ? (statusBruto as StatusSolicitacao)
    : 'pendente';
  const criadaEm = data(b['criadaEm']);

  let historico: EventoSolicitacao[] = Array.isArray(b['historico'])
    ? (b['historico'] as Bruto[])
        .filter((e) => typeof e === 'object' && e !== null && STATUS_VALIDOS.includes(e['status'] as StatusSolicitacao))
        .map((e) => {
          const evento: EventoSolicitacao = {
            status: e['status'] as StatusSolicitacao,
            data: data(e['data']),
            responsavel: texto(e['responsavel'], 'Não registrado'),
          };
          if (typeof e['observacao'] === 'string' && e['observacao']) {
            evento.observacao = e['observacao'];
          }
          return evento;
        })
    : [];

  // Reconstrói o histórico de registros da versão 1, que não o possuíam.
  if (historico.length === 0) {
    historico = [{ status: 'pendente', data: criadaEm, responsavel: 'Cliente' }];
    if (status !== 'pendente') {
      const evento: EventoSolicitacao = {
        status,
        data: data(b['respondidaEm'] ?? b['criadaEm']),
        responsavel: 'Administrador (versão anterior)',
      };
      if (typeof b['observacao'] === 'string' && b['observacao']) {
        evento.observacao = b['observacao'];
      }
      historico.push(evento);
    }
  }

  const solicitacao: Solicitacao = {
    id: b['id'],
    tipo: b['tipo'] === 'troca' ? 'troca' : 'retirada',
    status,
    clienteId: b['clienteId'],
    exemplarId,
    obraId: texto(b['obraId']) || obraDoExemplar(exemplarId),
    livroDesejado: normalizarResumo(b['livroDesejado']),
    criadaEm,
    atualizadaEm: data(b['atualizadaEm'] ?? historico[historico.length - 1].data),
    historico,
  };
  if (b['livroOferecido']) {
    solicitacao.livroOferecido = normalizarResumo(b['livroOferecido']);
  }
  const justificativa = texto(b['justificativa']) || texto(b['observacao']);
  if (justificativa) {
    solicitacao.justificativa = justificativa;
  }
  return solicitacao;
}

export function normalizarTransacao(b: Bruto, exemplarDaSolicitacao: (id: string) => string): Transacao | null {
  if (typeof b['id'] !== 'string' || typeof b['solicitacaoId'] !== 'string') {
    return null;
  }
  const transacao: Transacao = {
    id: b['id'],
    tipo: b['tipo'] === 'troca' ? 'troca' : 'doacao',
    solicitacaoId: b['solicitacaoId'],
    clienteId: texto(b['clienteId']),
    nomeDestinatario: texto(b['nomeDestinatario'], 'Não registrado'),
    exemplarId: texto(b['exemplarId']) || exemplarDaSolicitacao(b['solicitacaoId']),
    livroEntregue: normalizarResumo(b['livroEntregue']),
    data: data(b['data']),
    administrador: texto(b['administrador'], 'Não registrado (versão anterior)'),
  };
  if (b['livroRecebido']) {
    transacao.livroRecebido = normalizarResumo(b['livroRecebido']);
  }
  return transacao;
}

// Converte os dados da versão 1 para a versão 2.
// Livros com o mesmo título e autor passam a ser exemplares de uma única obra.
export function migrarDaVersao1(
  livros: Bruto[],
  solicitacoes: Bruto[],
  transacoes: Bruto[],
  gerarId: () => string,
): EstadoBiblioteca {
  const obras: Obra[] = [];
  const exemplares: Exemplar[] = [];
  const obraPorChave = new Map<string, Obra>();
  const demoUsadas = new Set<string>();

  const ordenados = livros
    .filter((l) => typeof l['id'] === 'string' && limparTexto(l['titulo']))
    .sort((a, b) => data(a['cadastradoEm']).localeCompare(data(b['cadastradoEm'])));

  let contador = 0;
  for (const livro of ordenados) {
    const titulo = limparTexto(livro['titulo']);
    const autor = limparTexto(livro['autor']) || 'Autor não informado';
    const descricao = texto(livro['descricao']).trim();
    const chave = chaveObra(titulo, autor);

    // Identifica os três livros de demonstração da versão 1 (mesmo título,
    // autor e texto de descrição), para diferenciá-los dos registros reais.
    const demo = DEMONSTRACAO_V1.find(
      (d) =>
        !demoUsadas.has(d.chave) &&
        chaveObra(d.obra.titulo, d.obra.autor) === chave &&
        d.exemplar.observacao === descricao,
    );

    let obra = obraPorChave.get(chave);
    if (!obra) {
      obra = {
        id: gerarId(),
        titulo,
        autor,
        categoria: demo ? demo.obra.categoria : 'Sem categoria',
        descricao: demo ? demo.obra.descricao : '',
        imagemUrl: '',
        cadastradaEm: data(livro['cadastradoEm']),
      };
      if (demo) {
        obra.demoChave = demo.obra.chave;
      }
      obraPorChave.set(chave, obra);
      obras.push(obra);
    }

    contador += 1;
    const exemplar: Exemplar = {
      // O exemplar mantém o id do livro antigo: as solicitações antigas
      // continuam apontando para ele.
      id: livro['id'] as string,
      obraId: obra.id,
      codigo: codigoExemplar(contador),
      estado: normalizarEstado(livro['estado']),
      disponibilidade: 'disponivel',
      origem: demo ? 'demonstracao' : livro['origem'] === 'troca' ? 'troca' : 'cadastro',
      observacao: descricao,
      cadastradoEm: data(livro['cadastradoEm']),
    };
    if (demo) {
      exemplar.demoChave = demo.chave;
      demoUsadas.add(demo.chave);
    }
    exemplares.push(exemplar);
  }

  const obraDoExemplar = (id: string) => exemplares.find((e) => e.id === id)?.obraId ?? '';
  const solicitacoesV2 = solicitacoes
    .map((s) => normalizarSolicitacao(s, obraDoExemplar))
    .filter((s): s is Solicitacao => s !== null);
  const exemplarDaSolicitacao = (id: string) => solicitacoesV2.find((s) => s.id === id)?.exemplarId ?? '';
  const transacoesV2 = transacoes
    .map((t) => normalizarTransacao(t, exemplarDaSolicitacao))
    .filter((t): t is Transacao => t !== null);

  return {
    obras,
    exemplares,
    solicitacoes: solicitacoesV2,
    transacoes: transacoesV2,
    contadorExemplares: contador,
    // A versão 1 sempre criava os três exemplos no primeiro acesso. Mesmo que
    // tenham sido removidos depois, eles não devem voltar.
    demoAplicadas: DEMONSTRACAO_V1.map((d) => d.chave),
  };
}

// Adiciona os livros de demonstração que ainda não foram aplicados.
// Retorna quantos exemplares foram adicionados.
export function aplicarDemonstracao(
  estado: EstadoBiblioteca,
  itens: ItemDemonstracao[],
  gerarId: () => string,
  agora: string,
): number {
  let adicionados = 0;
  for (const item of itens) {
    if (estado.demoAplicadas.includes(item.chave)) {
      continue;
    }
    if (estado.exemplares.some((e) => e.demoChave === item.chave)) {
      estado.demoAplicadas.push(item.chave);
      continue;
    }

    let obra =
      estado.obras.find((o) => o.demoChave === item.obra.chave) ??
      estado.obras.find((o) => chaveObra(o.titulo, o.autor) === chaveObra(item.obra.titulo, item.obra.autor));
    if (!obra) {
      obra = {
        id: gerarId(),
        titulo: item.obra.titulo,
        autor: item.obra.autor,
        categoria: item.obra.categoria,
        descricao: item.obra.descricao,
        imagemUrl: '',
        cadastradaEm: agora,
        demoChave: item.obra.chave,
      };
      estado.obras.push(obra);
    }

    estado.contadorExemplares += 1;
    estado.exemplares.push({
      id: gerarId(),
      obraId: obra.id,
      codigo: codigoExemplar(estado.contadorExemplares),
      estado: item.exemplar.estado,
      disponibilidade: 'disponivel',
      origem: 'demonstracao',
      observacao: item.exemplar.observacao,
      cadastradoEm: agora,
      demoChave: item.chave,
    });
    estado.demoAplicadas.push(item.chave);
    adicionados += 1;
  }
  return adicionados;
}
