import { Injectable, computed, inject, signal } from '@angular/core';
import { SENHA_ADMINISTRADOR_DEMO } from '../constantes';
import { Cliente, Sessao } from '../models/usuario.model';
import { ArmazenamentoService, CHAVES_ARMAZENAMENTO, gerarId } from './armazenamento.service';

/** Resultado das operações de entrada, usado para exibir mensagens na tela. */
export interface ResultadoEntrada {
  sucesso: boolean;
  mensagem: string;
}

/**
 * Service de identificação dos usuários (clientes e administrador).
 *
 * Importante: não é uma autenticação real. Sem backend, todos os dados ficam
 * no navegador e podem ser alterados pelo próprio usuário. A finalidade é
 * apenas separar as funcionalidades de cada perfil na interface.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly armazenamento = inject(ArmazenamentoService);

  /*
   * CARREGAMENTO INICIAL
   * Quando a aplicação inicia, o Angular cria este service uma única vez e
   * os signals abaixo já nascem com o conteúdo salvo no localStorage.
   * Por isso, ao atualizar a página, o usuário continua conectado e os
   * clientes cadastrados continuam existindo.
   */
  private readonly _clientes = signal<Cliente[]>(
    this.armazenamento.lerLista<Cliente>(CHAVES_ARMAZENAMENTO.clientes),
  );
  private readonly _sessao = signal<Sessao | null>(this.lerSessaoSalva());

  readonly clientes = this._clientes.asReadonly();
  readonly sessao = this._sessao.asReadonly();

  readonly estaConectado = computed(() => this._sessao() !== null);
  readonly ehAdministrador = computed(() => this._sessao()?.perfil === 'administrador');
  readonly ehCliente = computed(() => this._sessao()?.perfil === 'cliente');

  /** Cliente conectado no momento (ou `null` para administrador/visitante). */
  readonly clienteAtual = computed(() => {
    const clienteId = this._sessao()?.clienteId;
    return clienteId ? (this.buscarCliente(clienteId) ?? null) : null;
  });

  /**
   * Entrada de cliente.
   * Se já existir um cliente com o mesmo telefone, reaproveitamos o cadastro
   * (atualizando o nome); caso contrário, criamos um novo. Em seguida a
   * sessão é criada com o perfil "cliente".
   */
  entrarComoCliente(nome: string, telefone: string): ResultadoEntrada {
    const nomeLimpo = nome.trim().replace(/\s+/g, ' ');
    const telefoneLimpo = telefone.replace(/\D/g, '');

    if (nomeLimpo.length < 3) {
      return { sucesso: false, mensagem: 'Informe o seu nome completo.' };
    }
    if (telefoneLimpo.length < 10 || telefoneLimpo.length > 11) {
      return { sucesso: false, mensagem: 'Informe um telefone válido com DDD (10 ou 11 dígitos).' };
    }

    let cliente = this._clientes().find((c) => c.telefone === telefoneLimpo);

    if (cliente) {
      cliente = { ...cliente, nome: nomeLimpo };
      this._clientes.update((lista) => lista.map((c) => (c.id === cliente!.id ? cliente! : c)));
    } else {
      cliente = {
        id: gerarId(),
        nome: nomeLimpo,
        telefone: telefoneLimpo,
        cadastradoEm: new Date().toISOString(),
      };
      this._clientes.update((lista) => [...lista, cliente!]);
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

  /** Entrada de administrador com a senha de demonstração. */
  entrarComoAdministrador(senha: string): ResultadoEntrada {
    if (senha !== SENHA_ADMINISTRADOR_DEMO) {
      return { sucesso: false, mensagem: 'Senha de administrador incorreta.' };
    }

    this.iniciarSessao({
      perfil: 'administrador',
      nome: 'Administrador',
      iniciadaEm: new Date().toISOString(),
    });

    return { sucesso: true, mensagem: 'Acesso administrativo liberado.' };
  }

  /** Encerra a sessão e apaga o registro dela do localStorage. */
  sair(): void {
    this._sessao.set(null);
    this.armazenamento.remover(CHAVES_ARMAZENAMENTO.sessao);
  }

  buscarCliente(id: string): Cliente | undefined {
    return this._clientes().find((c) => c.id === id);
  }

  private iniciarSessao(sessao: Sessao): void {
    this._sessao.set(sessao);
    // A sessão também é salva, para sobreviver ao recarregamento da página.
    this.armazenamento.salvar(CHAVES_ARMAZENAMENTO.sessao, sessao);
  }

  /** Lê a sessão salva e confere se ela ainda é coerente. */
  private lerSessaoSalva(): Sessao | null {
    const sessao = this.armazenamento.lerObjeto<Sessao>(CHAVES_ARMAZENAMENTO.sessao);
    if (!sessao) {
      return null;
    }
    if (sessao.perfil === 'administrador') {
      return sessao;
    }
    // Uma sessão de cliente só é válida se o cliente ainda existir no cadastro.
    const clientes = this.armazenamento.lerLista<Cliente>(CHAVES_ARMAZENAMENTO.clientes);
    if (sessao.perfil === 'cliente' && clientes.some((c) => c.id === sessao.clienteId)) {
      return sessao;
    }
    return null;
  }
}
