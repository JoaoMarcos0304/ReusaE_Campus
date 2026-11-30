import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export { gerarId } from '../utils/id';

// Chaves usadas no localStorage. Ficam todas aqui para evitar erros de
// digitação e facilitar a consulta pelo DevTools do navegador
// (aba Application > Local Storage).
export const CHAVES_ARMAZENAMENTO = {
  versao: 'reusae.versao',
  obras: 'reusae.obras',
  exemplares: 'reusae.exemplares',
  solicitacoes: 'reusae.solicitacoes',
  transacoes: 'reusae.transacoes',
  clientes: 'reusae.clientes',
  sessao: 'reusae.sessao',
  contadorExemplares: 'reusae.contadorExemplares',
  demonstracao: 'reusae.demonstracao',
  // Versão 1: mantida apenas como cópia de segurança após a migração.
  livrosV1: 'reusae.livros',
} as const;

// Service responsável pela leitura e gravação no localStorage.
//
// Os demais services nunca acessam o localStorage diretamente: eles passam por
// aqui. Isso centraliza dois cuidados importantes:
//
// 1. O projeto usa SSR (renderização no servidor). No servidor não existe
//    `localStorage`, então só acessamos o armazenamento no navegador.
// 2. Os dados ficam salvos como texto JSON. Se o valor estiver corrompido,
//    `JSON.parse` lançaria um erro e derrubaria a aplicação. Por isso toda
//    leitura é protegida e, em caso de problema, devolve um valor padrão.
@Injectable({ providedIn: 'root' })
export class ArmazenamentoService {
  private readonly noNavegador = isPlatformBrowser(inject(PLATFORM_ID));

  // Indica se existe algum valor salvo para a chave.
  existe(chave: string): boolean {
    if (!this.noNavegador) {
      return false;
    }
    return localStorage.getItem(chave) !== null;
  }

  // Lê uma lista salva. Itens que não sejam objetos com um `id` em texto são
  // descartados, para que um dado inválido não quebre as telas.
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

  // Lê uma lista de textos (ex.: chaves de demonstração já aplicadas).
  lerTextos(chave: string): string[] {
    const valor = this.lerJson(chave);
    return Array.isArray(valor) ? valor.filter((v): v is string => typeof v === 'string') : [];
  }

  // Lê um número inteiro não negativo. Devolve 0 quando não existe ou é inválido.
  lerNumero(chave: string): number {
    const valor = this.lerJson(chave);
    return typeof valor === 'number' && Number.isInteger(valor) && valor >= 0 ? valor : 0;
  }

  // Lê um objeto salvo. Devolve `null` quando não existe ou é inválido.
  lerObjeto<T extends object>(chave: string): T | null {
    const valor = this.lerJson(chave);
    if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) {
      return null;
    }
    return valor as T;
  }

  // Converte o valor em JSON e grava no localStorage. Retorna `false` se a
  // gravação falhar (armazenamento cheio ou bloqueado).
  salvar(chave: string, valor: unknown): boolean {
    if (!this.noNavegador) {
      return false;
    }
    try {
      localStorage.setItem(chave, JSON.stringify(valor));
      return true;
    } catch (erro) {
      console.error(`Não foi possível salvar "${chave}" no localStorage.`, erro);
      return false;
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
