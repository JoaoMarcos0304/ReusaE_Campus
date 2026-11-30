# ReusaE Campus

> *O conhecimento cria raízes.*

Plataforma acadêmica de troca e doação de livros usados dentro de uma comunidade escolar. Os alunos disponibilizam livros que já usaram, solicitam os livros de que precisam, e a equipe responsável administra o acervo e as entregas. A página de Resultados mostra estimativas do impacto ambiental da reutilização.

A documentação acadêmica (requisitos, diagramas, fluxos e relatório de testes) está em [docs/documentacao-academica.md](docs/documentacao-academica.md).

## Tecnologias

| Item | Versão / uso |
| Angular | 22.3 (componentes standalone, signals, `input()`/`output()`, controle de fluxo `@if`/`@for`) |
| Gerenciador | npm |
| Formulários | `FormsModule` com `[(ngModel)]` |
| Roteamento | `provideRouter` + guards funcionais |
| SSR | `@angular/ssr` instalado; as rotas são renderizadas no navegador (`RenderMode.Client`), porque os dados vivem no `localStorage` |
| Persistência | `localStorage` do navegador |
| Testes | Vitest via `ng test` |

Nenhuma biblioteca de interface foi adicionada (sem Bootstrap, Tailwind ou Angular Material). Todo o CSS é próprio.

## Instalação e execução

```powershell
npm install
```

```powershell
ng serve
```

Acesse `http://localhost:4200/`. Para gerar a versão final:

```powershell
ng build
```

Para executar os testes unitários:

```powershell
ng test
```

### Acesso de demonstração

- **Cliente:** informe nome completo e telefone com DDD. O cadastro é criado (ou reaproveitado, se o telefone já existir).
- **Administrador:** a senha de demonstração é `admin123`. Ela não fica escrita no código: o código guarda apenas o hash SHA-256 (`HASH_SENHA_ADMINISTRADOR` em `src/core/constantes.ts`). Para trocar a senha, gere o hash da nova senha e substitua o valor:

```powershell
$s = 'nova-senha'; -join ([Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes($s)) | % { $_.ToString('x2') })
```

## Estrutura de diretórios

```text
src/
  app/                     Componente raiz, rotas e configuração (provideRouter, locale pt-BR)
  core/
    constantes.ts          Configurações editáveis (senha, instituição, créditos, parâmetros ambientais)
    dados-demonstracao.ts  Os 8 exemplares de demonstração
    migracao.ts            Normalização e migração dos dados do localStorage
    guards/                clienteGuard, administradorGuard, visitanteGuard
    models/                Interfaces: usuário/sessão, obra/exemplar, solicitação, transação
    services/              ArmazenamentoService, AuthService, BibliotecaService
    utils/                 Pesquisa, validação de URL de imagem, texto, geração de ids
  components/
    header/ footer/        Cabeçalho e rodapé com as logos oficiais
    livro-card/            Card expansível de obra + exemplares (input()/output())
    capa-livro/
    formulario-livro/      Cadastro/edição do administrador (input()/output())
    dialogo-confirmacao/   Modal nativo <dialog> com justificativa opcional
    etiqueta-status/       Status com cor + símbolo + texto
    aviso/                 Mensagens de retorno das operações
  pages/
    login/                 Tela de entrada (cliente ou administrador)
    home/                  Painel do cliente (/painel)
    admin/                 Painel administrativo (/admin)
    results/               Resultados ambientais públicos (/resultados)
  styles.css
public/assets/images/
  branding/                Logos e favicons
  botanical/               Elementos botânicos e ilustração
  books/capa-padrao.png    Capa padrão (logo oficial sobre o verde-botânico)
docs/
  identidade-visual/       Prancha original
  testes/validacao-local/  Execução alternativa dos testes
```

## Arquitetura

- **Páginas** (`pages/`) organizam a tela e reagem a eventos. **Componentes** (`components/`) são reutilizáveis e se comunicam pelos `input()`/`output()`. Todas as **regras de negócio** ficam no `BibliotecaService`.
- O estado é mantido em **signals**. As listas e os indicadores são `computed` e se atualizam sozinhos após cada operação.
- O `ArmazenamentoService` é o único ponto de acesso ao `localStorage`. Ele protege a leitura de JSON inválido e não acessa o armazenamento no servidor.
- **Antes de cada operação**, o `BibliotecaService` relê os dados do `localStorage`. Assim, uma aba desatualizada não sobrescreve a decisão tomada em outra aba. O evento `storage` também mantém as abas sincronizadas.

### Rotas

| Rota | Acesso | Página |
| --- | --- | --- |
| `/login` | visitantes (quem está conectado vai para o próprio painel) | Login |
| `/painel` | somente cliente | Painel do cliente |
| `/admin` | somente administrador | Painel administrativo |
| `/resultados` | público | Resultados |

## Modelos de dados

- **Obra:** título, autor, categoria, descrição e URL da capa. Uma obra pode ter vários exemplares.
- **Exemplar:** unidade física, com código próprio (`EX-0001`), estado de conservação (Novo, Ótimo, Bom, Regular), disponibilidade (disponível, reservado, indisponível), origem e observações.
- **Solicitação:** tipo (retirada ou troca), status (pendente, aceita, recusada, cancelada, concluída), cliente, exemplar, cópia dos dados do livro, livro oferecido, justificativa e linha do tempo de eventos.
- **Transação:** registro da operação concluída, com cópia dos livros envolvidos, destinatário, data e administrador responsável.
- **Cliente** e **Sessão:** identificação do usuário e do perfil conectado.

### Chaves no `localStorage`

`reusae.versao`, `reusae.obras`, `reusae.exemplares`, `reusae.solicitacoes`, `reusae.transacoes`, `reusae.clientes`, `reusae.sessao`, `reusae.contadorExemplares`, `reusae.demonstracao`, `reusae.livros`.

### Migração e dados de demonstração

- Dados da versão 1 são migrados automaticamente na primeira abertura. Livros viram exemplares **com o mesmo id**, livros com o mesmo título e autor são agrupados numa obra, "confirmada" vira "concluída", e "Desgastado" vira "Regular". Nada é apagado.
- Os 8 exemplares de demonstração são adicionados **uma única vez**: cada um tem uma chave registrada em `reusae.demonstracao`. Recarregar a página não duplica nada, e um exemplo removido pelo administrador não volta. "Dom Casmurro" já existia entre os três exemplos originais, por isso entra como **segundo exemplar** da mesma obra (7 obras, 8 exemplares).

## Regras de negócio

1. O cliente solicita um exemplar **disponível** (retirada) ou oferece um livro em troca. A solicitação fica **pendente**.
2. Um cliente não pode ter duas solicitações em andamento (pendente ou aceita) para o mesmo exemplar.
3. O administrador **aceita** (o exemplar fica **reservado**) ou **recusa** (com justificativa opcional; a disponibilidade não muda).
4. Ao aceitar, as outras solicitações pendentes do mesmo exemplar são **recusadas automaticamente**, com a justificativa "Exemplar reservado para outra solicitação". Só existe uma reserva ativa por exemplar.
5. Com a solicitação aceita, o cliente vê o aviso de retirada, com endereço e horário configurados.
6. O administrador usa **Confirmar conclusão** (com confirmação). A solicitação passa a **concluída**, o exemplar fica **indisponível** e a transação é registrada. Na troca, o livro oferecido entra no acervo como novo exemplar disponível.
7. **Cancelamentos:** o cliente cancela apenas as próprias solicitações pendentes. O administrador pode cancelar pendentes e aceitas; ao cancelar uma aceita, o exemplar volta a ficar disponível.
8. Exemplares reservados ou com solicitações em andamento **não podem ser removidos**. O histórico é preservado, porque solicitações e transações guardam cópias dos dados.
9. Os indicadores ambientais contam **somente operações concluídas**, uma vez por solicitação.

## Configurações (`src/core/constantes.ts`)

| `HASH_SENHA_ADMINISTRADOR` | senha de demonstração `admin123` |

## Limitações conhecidas

### Segurança

- **Não há backend.** A separação entre cliente e administrador acontece no navegador. Guards e verificações no service organizam a navegação e impedem o uso acidental, mas **não são segurança de produção**: quem edita o `localStorage` pelo DevTools pode alterar a própria sessão ou os dados.
- A senha não é salva no `localStorage` e só o hash fica no código. Ainda assim, um hash de senha fraca pode ser descoberto por força bruta. Em produção, a autenticação e a autorização precisariam ser verificadas no servidor.
- O login do administrador usa `crypto.subtle`, disponível apenas em contexto seguro (`https` ou `localhost`).
- Nome e telefone dos clientes ficam no `localStorage` do navegador, legíveis por quem usa o mesmo navegador.

### Dados

- Os dados ficam **apenas no navegador** em que foram criados. Eles não são compartilhados entre dispositivos nem entre navegadores diferentes, e limpar os dados do site apaga tudo.
- A releitura antes de cada operação reduz conflitos entre abas, mas o `localStorage` não oferece transações. Uso real por vários usuários exigiria um banco de dados compartilhado.

### Imagens

- As capas dependem de links externos (HTTPS). O site de origem pode bloquear a exibição (hotlink) ou remover a imagem; nesse caso a capa padrão é exibida. Use somente imagens cuja exibição seja permitida.
