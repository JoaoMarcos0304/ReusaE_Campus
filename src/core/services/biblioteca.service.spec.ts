import { Injector, PLATFORM_ID, runInInjectionContext } from '@angular/core';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot } from '@angular/router';
import { administradorGuard, clienteGuard, visitanteGuard } from '../guards/autenticado.guard';
import { DadosLivro } from '../models/livro.model';
import { ArmazenamentoService, CHAVES_ARMAZENAMENTO } from './armazenamento.service';
import { AuthService } from './auth.service';
import { BibliotecaService } from './biblioteca.service';

// Cria uma instância nova dos services sobre o MESMO localStorage, como
// acontece ao recarregar a página ou ao abrir uma segunda aba.
function abrirAplicacao() {
  const injector = Injector.create({
    providers: [
      { provide: PLATFORM_ID, useValue: 'browser' },
      { provide: ArmazenamentoService, deps: [] },
      { provide: AuthService, deps: [] },
      { provide: BibliotecaService, deps: [] },
      { provide: Router, useValue: { parseUrl: (url: string) => ({ destino: url }) } },
    ],
  });
  return { injector, auth: injector.get(AuthService), biblioteca: injector.get(BibliotecaService) };
}

// Sessão de administrador gravada diretamente (o login por senha tem teste próprio).
function entrarComoAdministrador(auth: AuthService): void {
  localStorage.setItem(
    CHAVES_ARMAZENAMENTO.sessao,
    JSON.stringify({ perfil: 'administrador', nome: 'Administrador', iniciadaEm: new Date().toISOString() }),
  );
  auth.recarregar();
}

function entrarComoCliente(auth: AuthService, nome: string, telefone: string): string {
  expect(auth.entrarComoCliente(nome, telefone).sucesso).toBe(true);
  return auth.clienteAtual()!.id;
}

const LIVRO: DadosLivro = {
  titulo: 'Vidas Secas',
  autor: 'Graciliano Ramos',
  categoria: 'Literatura brasileira',
  descricao: 'Romance de 1938.',
  imagemUrl: '',
  estado: 'Bom',
  observacao: '',
};

function exemplarDisponivel(biblioteca: BibliotecaService, titulo: string) {
  const item = biblioteca.catalogo().find((i) => i.obra.titulo === titulo)!;
  return item.exemplares.find((e) => e.disponibilidade === 'disponivel')!;
}

function executarGuard(injector: Injector, guard: typeof clienteGuard): unknown {
  return runInInjectionContext(injector, () =>
    guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
  );
}

describe('BibliotecaService', () => {
  beforeEach(() => localStorage.clear());

  describe('livros de demonstração', () => {
    it('cria 8 exemplares (7 obras) no primeiro acesso', () => {
      const { biblioteca } = abrirAplicacao();
      expect(biblioteca.resumoAdministrativo().exemplares).toBe(8);
      expect(biblioteca.catalogo()).toHaveLength(7);
      const dom = biblioteca.catalogo().find((i) => i.obra.titulo === 'Dom Casmurro');
      expect(dom?.exemplares).toHaveLength(2);
    });

    it('não duplica os exemplos ao recarregar a página', () => {
      abrirAplicacao();
      abrirAplicacao();
      const { biblioteca } = abrirAplicacao();
      expect(biblioteca.resumoAdministrativo().exemplares).toBe(8);
    });

    it('não recria um exemplo removido pelo administrador', () => {
      const primeira = abrirAplicacao();
      entrarComoAdministrador(primeira.auth);
      const ex = exemplarDisponivel(primeira.biblioteca, 'O Cortiço');
      expect(primeira.biblioteca.removerExemplar(ex.id).sucesso).toBe(true);
      const { biblioteca } = abrirAplicacao();
      expect(biblioteca.catalogo().some((i) => i.obra.titulo === 'O Cortiço')).toBe(false);
    });

    it('migra dados da versão 1 sem apagar a cópia antiga', () => {
      localStorage.setItem(
        CHAVES_ARMAZENAMENTO.livrosV1,
        JSON.stringify([
          { id: 'antigo', titulo: 'Livro Real', autor: 'Autor Real', estado: 'Bom', descricao: '', origem: 'cadastro', cadastradoEm: '2026-01-01T00:00:00.000Z' },
        ]),
      );
      const { biblioteca } = abrirAplicacao();
      expect(biblioteca.buscarExemplar('antigo')?.codigo).toBe('EX-0001');
      // 1 livro real + 5 exemplos novos (os 3 exemplos da versão 1 não voltam).
      expect(biblioteca.resumoAdministrativo().exemplares).toBe(6);
      expect(localStorage.getItem(CHAVES_ARMAZENAMENTO.livrosV1)).not.toBe(null);
      expect(localStorage.getItem(CHAVES_ARMAZENAMENTO.versao)).toBe('2');
    });
  });

  describe('cadastro de livros', () => {
    it('cadastra um livro válido', () => {
      const { auth, biblioteca } = abrirAplicacao();
      entrarComoAdministrador(auth);
      const r = biblioteca.cadastrarLivro(LIVRO);
      expect(r.sucesso).toBe(true);
      expect(biblioteca.catalogo().some((i) => i.obra.titulo === 'Vidas Secas')).toBe(true);
      // Persistido: uma nova "aba" enxerga o livro.
      expect(abrirAplicacao().biblioteca.catalogo().some((i) => i.obra.titulo === 'Vidas Secas')).toBe(true);
    });

    it('recusa formulário inválido', () => {
      const { auth, biblioteca } = abrirAplicacao();
      entrarComoAdministrador(auth);
      expect(biblioteca.cadastrarLivro({ ...LIVRO, titulo: '   ' }).mensagem).toBe('Informe o título do livro.');
      expect(biblioteca.cadastrarLivro({ ...LIVRO, categoria: '' }).sucesso).toBe(false);
      expect(biblioteca.cadastrarLivro({ ...LIVRO, imagemUrl: 'http://inseguro.com/a.jpg' }).sucesso).toBe(false);
    });

    it('adiciona um novo exemplar a uma obra existente', () => {
      const { auth, biblioteca } = abrirAplicacao();
      entrarComoAdministrador(auth);
      biblioteca.cadastrarLivro(LIVRO);
      biblioteca.cadastrarLivro({ ...LIVRO, titulo: 'vidas  secas', estado: 'Novo' });
      const item = biblioteca.catalogo().find((i) => i.obra.titulo === 'Vidas Secas');
      expect(item?.exemplares).toHaveLength(2);
    });

    it('bloqueia operações administrativas para clientes', () => {
      const { auth, biblioteca } = abrirAplicacao();
      entrarComoCliente(auth, 'Ana Souza', '11987654321');
      expect(biblioteca.cadastrarLivro(LIVRO).sucesso).toBe(false);
      const ex = exemplarDisponivel(biblioteca, 'O Cortiço');
      expect(biblioteca.removerExemplar(ex.id).sucesso).toBe(false);
    });
  });

  describe('ciclo de vida das solicitações', () => {
    it('ao aceitar, o exemplar fica reservado', () => {
      const { auth, biblioteca } = abrirAplicacao();
      const ana = entrarComoCliente(auth, 'Ana Souza', '11987654321');
      const ex = exemplarDisponivel(biblioteca, 'O Cortiço');
      expect(biblioteca.solicitarRetirada(ex.id, ana).sucesso).toBe(true);

      entrarComoAdministrador(auth);
      const s = biblioteca.pendentes()[0];
      expect(biblioteca.aceitar(s.id).sucesso).toBe(true);
      expect(biblioteca.buscarExemplar(ex.id)?.disponibilidade).toBe('reservado');
      expect(biblioteca.aceitas()).toHaveLength(1);
    });

    it('bloqueia solicitação duplicada do mesmo cliente', () => {
      const { auth, biblioteca } = abrirAplicacao();
      const ana = entrarComoCliente(auth, 'Ana Souza', '11987654321');
      const ex = exemplarDisponivel(biblioteca, 'O Cortiço');
      expect(biblioteca.solicitarRetirada(ex.id, ana).sucesso).toBe(true);
      expect(biblioteca.solicitarRetirada(ex.id, ana).sucesso).toBe(false);
      expect(biblioteca.solicitarTroca({ titulo: 'X', autor: 'Y', estado: 'Bom', exemplarDesejadoId: ex.id }, ana).sucesso).toBe(false);
      expect(biblioteca.pendentes()).toHaveLength(1);
    });

    it('dois clientes pedem o mesmo exemplar: apenas uma reserva ativa', () => {
      const { auth, biblioteca } = abrirAplicacao();
      const ex = exemplarDisponivel(biblioteca, 'O Cortiço');
      const ana = entrarComoCliente(auth, 'Ana Souza', '11987654321');
      biblioteca.solicitarRetirada(ex.id, ana);
      const bruno = entrarComoCliente(auth, 'Bruno Lima', '11912345678');
      biblioteca.solicitarRetirada(ex.id, bruno);
      expect(biblioteca.pendentes()).toHaveLength(2);

      entrarComoAdministrador(auth);
      const daAna = biblioteca.pendentes().find((s) => s.clienteId === ana)!;
      const doBruno = biblioteca.pendentes().find((s) => s.clienteId === bruno)!;
      expect(biblioteca.aceitar(daAna.id).sucesso).toBe(true);

      const bruno2 = biblioteca.solicitacoes().find((s) => s.id === doBruno.id)!;
      expect(bruno2.status).toBe('recusada');
      expect(bruno2.justificativa).toContain('reservado');
      expect(biblioteca.aceitar(doBruno.id).sucesso).toBe(false);
      expect(biblioteca.aceitas()).toHaveLength(1);
    });

    it('cliente cancela pendente, mas não pode cancelar uma aceita', () => {
      const { auth, biblioteca } = abrirAplicacao();
      const ana = entrarComoCliente(auth, 'Ana Souza', '11987654321');
      const ex1 = exemplarDisponivel(biblioteca, 'O Cortiço');
      const ex2 = exemplarDisponivel(biblioteca, 'O Pequeno Príncipe');
      biblioteca.solicitarRetirada(ex1.id, ana);
      biblioteca.solicitarRetirada(ex2.id, ana);
      const s1 = biblioteca.solicitacoes().find((s) => s.exemplarId === ex1.id)!;
      const s2 = biblioteca.solicitacoes().find((s) => s.exemplarId === ex2.id)!;

      expect(biblioteca.cancelarPeloCliente(s1.id, ana).sucesso).toBe(true);
      expect(biblioteca.solicitacoes().find((s) => s.id === s1.id)?.status).toBe('cancelada');
      expect(biblioteca.buscarExemplar(ex1.id)?.disponibilidade).toBe('disponivel');

      entrarComoAdministrador(auth);
      biblioteca.aceitar(s2.id);
      auth.entrarComoCliente('Ana Souza', '11987654321');
      expect(biblioteca.cancelarPeloCliente(s2.id, ana).sucesso).toBe(false);
    });

    it('administrador cancela reserva e o exemplar volta a ficar disponível', () => {
      const { auth, biblioteca } = abrirAplicacao();
      const ana = entrarComoCliente(auth, 'Ana Souza', '11987654321');
      const ex = exemplarDisponivel(biblioteca, 'O Cortiço');
      biblioteca.solicitarRetirada(ex.id, ana);
      entrarComoAdministrador(auth);
      const s = biblioteca.pendentes()[0];
      biblioteca.aceitar(s.id);
      expect(biblioteca.cancelarPeloAdministrador(s.id, 'Não compareceu').sucesso).toBe(true);
      expect(biblioteca.buscarExemplar(ex.id)?.disponibilidade).toBe('disponivel');
      const final = biblioteca.solicitacoes().find((x) => x.id === s.id)!;
      expect(final.status).toBe('cancelada');
      expect(final.historico.map((h) => h.status)).toEqual(['pendente', 'aceita', 'cancelada']);
    });

    it('recusar não altera a disponibilidade', () => {
      const { auth, biblioteca } = abrirAplicacao();
      const ana = entrarComoCliente(auth, 'Ana Souza', '11987654321');
      const ex = exemplarDisponivel(biblioteca, 'O Cortiço');
      biblioteca.solicitarRetirada(ex.id, ana);
      entrarComoAdministrador(auth);
      expect(biblioteca.recusar(biblioteca.pendentes()[0].id, 'Exemplar em revisão').sucesso).toBe(true);
      expect(biblioteca.buscarExemplar(ex.id)?.disponibilidade).toBe('disponivel');
    });

    it('conclusão da troca: status concluído, exemplar entregue e livro recebido cadastrado', () => {
      const { auth, biblioteca } = abrirAplicacao();
      const ana = entrarComoCliente(auth, 'Ana Souza', '11987654321');
      const ex = exemplarDisponivel(biblioteca, 'A Revolução dos Bichos');
      expect(
        biblioteca.solicitarTroca({ titulo: 'Capitães da Areia', autor: 'Jorge Amado', estado: 'Ótimo', exemplarDesejadoId: ex.id }, ana).sucesso,
      ).toBe(true);

      entrarComoAdministrador(auth);
      const s = biblioteca.pendentes()[0];
      expect(biblioteca.concluir(s.id).sucesso).toBe(false); // ainda não foi aceita
      biblioteca.aceitar(s.id);
      expect(biblioteca.concluir(s.id).sucesso).toBe(true);
      expect(biblioteca.concluir(s.id).sucesso).toBe(false); // clique repetido

      expect(biblioteca.solicitacoes().find((x) => x.id === s.id)?.status).toBe('concluida');
      expect(biblioteca.buscarExemplar(ex.id)?.disponibilidade).toBe('indisponivel');
      const recebido = biblioteca.catalogo().find((i) => i.obra.titulo === 'Capitães da Areia');
      expect(recebido?.exemplares[0].disponibilidade).toBe('disponivel');
      expect(recebido?.exemplares[0].origem).toBe('troca');
      expect(biblioteca.transacoes()).toHaveLength(1);
      expect(biblioteca.transacoes()[0].administrador).toBe('Administrador');
    });

    it('não remove exemplar com solicitação em andamento', () => {
      const { auth, biblioteca } = abrirAplicacao();
      const ana = entrarComoCliente(auth, 'Ana Souza', '11987654321');
      const ex = exemplarDisponivel(biblioteca, 'O Cortiço');
      biblioteca.solicitarRetirada(ex.id, ana);
      entrarComoAdministrador(auth);
      expect(biblioteca.removerExemplar(ex.id).sucesso).toBe(false);
      biblioteca.aceitar(biblioteca.pendentes()[0].id);
      expect(biblioteca.removerExemplar(ex.id).sucesso).toBe(false);
      expect(biblioteca.buscarExemplar(ex.id)).toBeTruthy();
    });
  });

  describe('indicadores ambientais', () => {
    it('contam somente operações concluídas', () => {
      const { auth, biblioteca } = abrirAplicacao();
      const ana = entrarComoCliente(auth, 'Ana Souza', '11987654321');
      const exA = exemplarDisponivel(biblioteca, 'O Cortiço');
      const exB = exemplarDisponivel(biblioteca, 'O Pequeno Príncipe');
      const exC = exemplarDisponivel(biblioteca, 'Gramática Reflexiva');
      biblioteca.solicitarRetirada(exA.id, ana);
      biblioteca.solicitarRetirada(exB.id, ana);
      biblioteca.solicitarRetirada(exC.id, ana);
      expect(biblioteca.indicadores().livrosReutilizados).toBe(0);

      entrarComoAdministrador(auth);
      const [s1, s2, s3] = biblioteca.pendentes();
      biblioteca.aceitar(s1.id);
      biblioteca.aceitar(s2.id);
      biblioteca.recusar(s3.id);
      expect(biblioteca.indicadores().livrosReutilizados).toBe(0); // aceitas ainda não contam
      biblioteca.concluir(s1.id);

      const ind = biblioteca.indicadores();
      expect(ind.livrosReutilizados).toBe(1);
      expect(ind.folhasPoupadas).toBe(150);
      expect(ind.arvoresPreservadas).toBeCloseTo(150 / 8333, 6);
    });
  });

  describe('concorrência entre abas', () => {
    it('uma aba desatualizada não cria uma segunda reserva para o mesmo exemplar', () => {
      const abaA = abrirAplicacao();
      const ex = exemplarDisponivel(abaA.biblioteca, 'O Cortiço');
      const ana = entrarComoCliente(abaA.auth, 'Ana Souza', '11987654321');
      abaA.biblioteca.solicitarRetirada(ex.id, ana);
      const bruno = entrarComoCliente(abaA.auth, 'Bruno Lima', '11912345678');
      abaA.biblioteca.solicitarRetirada(ex.id, bruno);
      entrarComoAdministrador(abaA.auth);

      // Segunda aba aberta antes da decisão (vê as duas pendentes).
      const abaB = abrirAplicacao();
      const [p1, p2] = abaB.biblioteca.pendentes();

      expect(abaA.biblioteca.aceitar(p1.id).sucesso).toBe(true);
      // A aba B ainda mostra p2 como pendente, mas a operação relê os dados.
      expect(abaB.biblioteca.aceitar(p2.id).sucesso).toBe(false);
      expect(abrirAplicacao().biblioteca.aceitas()).toHaveLength(1);
    });
  });

  describe('guards de rota', () => {
    it('cliente que acessa /admin é levado ao próprio painel', () => {
      const { injector, auth } = abrirAplicacao();
      entrarComoCliente(auth, 'Ana Souza', '11987654321');
      expect(executarGuard(injector, administradorGuard)).toEqual({ destino: '/painel' });
      expect(executarGuard(injector, clienteGuard)).toBe(true);
    });

    it('administrador acessa /admin, e visitantes vão para o login', () => {
      const { injector, auth } = abrirAplicacao();
      expect(executarGuard(injector, administradorGuard)).toEqual({ destino: '/login' });
      expect(executarGuard(injector, visitanteGuard)).toBe(true);
      entrarComoAdministrador(auth);
      expect(executarGuard(injector, administradorGuard)).toBe(true);
      expect(executarGuard(injector, clienteGuard)).toEqual({ destino: '/admin' });
    });
  });

  describe('login do administrador', () => {
    it('aceita a senha correta e recusa a incorreta, sem salvar a senha', async () => {
      const { auth } = abrirAplicacao();
      expect((await auth.entrarComoAdministrador('errada')).sucesso).toBe(false);
      expect(auth.ehAdministrador()).toBe(false);
      expect((await auth.entrarComoAdministrador('admin123')).sucesso).toBe(true);
      expect(auth.ehAdministrador()).toBe(true);
      const tudo = Array.from({ length: localStorage.length }, (_, i) => localStorage.getItem(localStorage.key(i)!)).join(' ');
      expect(tudo.includes('admin123')).toBe(false);
    });
  });
});
