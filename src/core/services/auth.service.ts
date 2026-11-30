import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ADMINISTRADOR, HASH_SENHA_ADMINISTRADOR } from '../constantes';
import { Cliente, Sessao } from '../models/usuario.model';
import { ArmazenamentoService, CHAVES_ARMAZENAMENTO, gerarId } from './armazenamento.service';

// Resultado das operações de entrada, usado para exibir mensagens na tela.
export interface ResultadoEntrada {
  sucesso: boolean;
  mensagem: string;
}

async function sha256(texto: string): Promise<string | null> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    return null;
  }
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}

// Service de identificação dos usuários (clientes e administrador).
// Importante: não é uma autenticação real.
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly armazenamento = inject(ArmazenamentoService);
  private readonly _clientes = signal<Cliente[]>(
    this.armazenamento.lerLista<Cliente>(CHAVES_ARMAZENAMENTO.clientes),
  );
  private readonly _sessao = signal<Sessao | null>(this.lerSessaoSalva());

  readonly clientes = this._clientes.asReadonly();
  readonly sessao = this._sessao.asReadonly();

  readonly estaConectado = computed(() => this._sessao() !== null);
  readonly ehAdministrador = computed(() => this._sessao()?.perfil === 'administrador');
  readonly ehCliente = computed(() => this._sessao()?.perfil === 'cliente');

  // Cliente conectado no momento (ou `null` para administrador/visitante).
  readonly clienteAtual = computed(() => {
    const clienteId = this._sessao()?.clienteId;
    return clienteId ? (this._clientes().find((c) => c.id === clienteId) ?? null) : null;
  });

  constructor() {
    if (isPlatformBrowser(inject(PLATFORM_ID))) {
      window.addEventListener('storage', (evento) => {
        if (evento.key === CHAVES_ARMAZENAMENTO.clientes || evento.key === CHAVES_ARMAZENAMENTO.sessao || evento.key === null) {
          this.recarregar();
        }
      });
    }
  }

  entrarComoCliente(nome: string, telefone: string): ResultadoEntrada {
    const nomeLimpo = nome.trim().replace(/\s+/g, ' ');
    const telefoneLimpo = telefone.replace(/\D/g, '');

    if (nomeLimpo.length < 3) {
      return { sucesso: false, mensagem: 'Informe o seu nome completo.' };
    }
    if (telefoneLimpo.length < 10 || telefoneLimpo.length > 11) {
      return { sucesso: false, mensagem: 'Informe um telefone válido com DDD (10 ou 11 dígitos).' };
    }

    this.recarregar();
    let cliente = this._clientes().find((c) => c.telefone === telefoneLimpo);

    if (cliente) {
      cliente = { ...cliente, nome: nomeLimpo.slice(0, 120) };
      const atualizado = cliente;
      this._clientes.update((lista) => lista.map((c) => (c.id === atualizado.id ? atualizado : c)));
    } else {
      cliente = {
        id: gerarId(),
        nome: nomeLimpo.slice(0, 120),
        telefone: telefoneLimpo,
        cadastradoEm: new Date().toISOString(),
      };
      const novo = cliente;
      this._clientes.update((lista) => [...lista, novo]);
    }

    // Atualização do localStorage: a lista completa de clientes é regravada.
    this.armazenamento.salvar(CHAVES_ARMAZENAMENTO.clientes, this._clientes());

    this.iniciarSessao({
      perfil: 'cliente',
      nome: cliente.nome,
      clienteId: cliente.id,
      iniciadaEm: new Date().toISOString(),
    });

    return { sucesso: true, mensagem: `Bem-vindo(a), ${cliente.nome}!` };
  }

  // Entrada de administrador: compara o SHA-256 da senha digitada com o hash
  // configurado. A senha digitada não é salva em lugar nenhum.
  async entrarComoAdministrador(senha: string): Promise<ResultadoEntrada> {
    if (!senha) {
      return { sucesso: false, mensagem: 'Informe a senha de administrador.' };
    }
    const hash = await sha256(senha);
    if (hash === null) {
      return {
        sucesso: false,
        mensagem: 'O acesso administrativo exige uma conexão segura (https ou localhost).',
      };
    }
    if (hash !== HASH_SENHA_ADMINISTRADOR) {
      return { sucesso: false, mensagem: 'Senha de administrador incorreta.' };
    }

    this.iniciarSessao({
      perfil: 'administrador',
      nome: ADMINISTRADOR.nome,
      iniciadaEm: new Date().toISOString(),
    });

    return { sucesso: true, mensagem: 'Acesso administrativo liberado.' };
  }

  // Encerra a sessão e apaga o registro dela do localStorage.
  sair(): void {
    this._sessao.set(null);
    this.armazenamento.remover(CHAVES_ARMAZENAMENTO.sessao);
  }

  buscarCliente(id: string): Cliente | undefined {
    return this._clientes().find((c) => c.id === id);
  }

  // Relê clientes e sessão do localStorage.
  recarregar(): void {
    this._clientes.set(this.armazenamento.lerLista<Cliente>(CHAVES_ARMAZENAMENTO.clientes));
    this._sessao.set(this.lerSessaoSalva());
  }

  private iniciarSessao(sessao: Sessao): void {
    this._sessao.set(sessao);
    // A sessão também é salva, para sobreviver ao recarregamento da página.
    this.armazenamento.salvar(CHAVES_ARMAZENAMENTO.sessao, sessao);
  }

  // Lê a sessão salva e confere se ela ainda é coerente.
  private lerSessaoSalva(): Sessao | null {
    const sessao = this.armazenamento.lerObjeto<Sessao>(CHAVES_ARMAZENAMENTO.sessao);
    if (!sessao) {
      return null;
    }
    if (sessao.perfil === 'administrador') {
      return { ...sessao, nome: ADMINISTRADOR.nome };
    }
    // Uma sessão de cliente só é válida se o cliente ainda existir no cadastro.
    const clientes = this.armazenamento.lerLista<Cliente>(CHAVES_ARMAZENAMENTO.clientes);
    const cliente = clientes.find((c) => c.id === sessao.clienteId);
    if (sessao.perfil === 'cliente' && cliente) {
      return { ...sessao, nome: cliente.nome };
    }
    return null;
  }
}
