import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

/**
 * Chaves usadas no localStorage. Ficam todas aqui para evitar erros de
 * digitação e facilitar a consulta pelo DevTools do navegador
 * (aba Application > Local Storage).
 */
export const CHAVES_ARMAZENAMENTO = {
  livros: 'reusae.livros',
  solicitacoes: 'reusae.solicitacoes',
  transacoes: 'reusae.transacoes',
  clientes: 'reusae.clientes',
  sessao: 'reusae.sessao',
} as const;

/**
 * Service responsável pela leitura e gravação no localStorage.
 *
 * Os demais services nunca acessam o localStorage diretamente: eles passam por
 * aqui. Isso centraliza dois cuidados importantes:
 *
 * 1. O projeto usa SSR (renderização no servidor). No servidor não existe
 *    `localStorage`, então só acessamos o armazenamento quando o código está
 *    rodando no navegador.
 * 2. Os dados ficam salvos como texto JSON. Se alguém editar o valor à mão ou
 *    ele estiver corrompido, `JSON.parse` lançaria um erro e derrubaria a
 *    aplicação. Por isso toda leitura é protegida e, em caso de problema,
 *    devolve um valor padrão.
 */
@Injectable({ providedIn: 'root' })
export class ArmazenamentoService {
  private readonly noNavegador = isPlatformBrowser(inject(PLATFORM_ID));

  /** Indica se existe algum valor salvo para a chave. */
  existe(chave: string): boolean {
    if (!this.noNavegador) {
      return false;
    }
    return localStorage.getItem(chave) !== null;
  }

  /**
   * Lê uma lista salva. Itens que não sejam objetos com um `id` em texto são
   * descartados, para que um dado inválido não quebre as telas.
   */
  lerLista<T extends { id: string }>(chave: string): T[] {
    const valor = this.lerJson(chave);
    if (!Array.isArray(valor)) {
      return [];
    }
    return valor.filter(
      (item): item is T =>
        typeof item === 'object' && item !== null && typeof (item as { id?: unknown }).id === 'string',
    );
  }

  /** Lê um objeto salvo. Devolve `null` quando não existe ou é inválido. */
  lerObjeto<T extends object>(chave: string): T | null {
    const valor = this.lerJson(chave);
    if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) {
      return null;
    }
    return valor as T;
  }

  /** Converte o valor em JSON e grava no localStorage. */
  salvar(chave: string, valor: unknown): void {
    if (!this.noNavegador) {
      return;
    }
    try {
      localStorage.setItem(chave, JSON.stringify(valor));
    } catch (erro) {
      // Pode acontecer quando o armazenamento está cheio ou bloqueado
      // (por exemplo, em algumas janelas anônimas).
      console.error(`Não foi possível salvar "${chave}" no localStorage.`, erro);
    }
  }

  remover(chave: string): void {
    if (this.noNavegador) {
      localStorage.removeItem(chave);
    }
  }

  private lerJson(chave: string): unknown {
    if (!this.noNavegador) {
      return null;
    }
    const texto = localStorage.getItem(chave);
    if (texto === null) {
      return null;
    }
    try {
      return JSON.parse(texto);
    } catch {
      console.warn(`O valor salvo em "${chave}" não é um JSON válido e foi ignorado.`);
      return null;
    }
  }
}

/**
 * Gera um identificador único.
 * Usa `crypto.randomUUID()` quando disponível; caso contrário (por exemplo,
 * ao acessar por http em outro computador da rede), combina data e número
 * aleatório.
 */
export function gerarId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
