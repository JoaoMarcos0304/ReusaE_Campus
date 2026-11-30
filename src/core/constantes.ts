// Configurações do ReusaE Campus.
//
// Tudo o que pode precisar de ajuste (acesso administrativo, dados da
// instituição, créditos e parâmetros ambientais) fica concentrado aqui, para
// ser fácil de localizar e alterar. Valores vazios ('') são exibidos na
// interface como "a definir"; nada é inventado no lugar deles.

// ---------------------------------------------------------------------------
// Acesso administrativo
// ---------------------------------------------------------------------------

// Hash SHA-256 da senha de DEMONSTRAÇÃO do administrador ("admin123").
//
// A senha não fica escrita em texto puro no código nem é gravada no
// localStorage: a tela de login calcula o SHA-256 do que foi digitado e
// compara com este valor. Para trocar a senha, gere o hash da nova senha
// (por exemplo, no PowerShell, conforme o README) e substitua o valor.
//
// ATENÇÃO: sem backend, esta verificação acontece no navegador e serve apenas
// para separar os perfis numa demonstração acadêmica. Ela NÃO oferece
// segurança de produção (veja "Limitações de segurança" no README).
export const HASH_SENHA_ADMINISTRADOR =
  '240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9';

// Identificação exibida no cabeçalho e registrada no histórico das operações
// confirmadas pelo administrador.
export const ADMINISTRADOR = {
  nome: 'Administrador',
} as const;

// ---------------------------------------------------------------------------
// Instituição (aviso de retirada exibido ao cliente)
// ---------------------------------------------------------------------------

// Dados da instituição exibidos no aviso de solicitação aceita.
export const INSTITUICAO = {
  nome: 'Escola Municipal Padre Aguiar',
  endereco: 'Rua Farroupilha S/N - Zona Urbana - Patagônia, Vitória da Conquista - BA.',
  horarioFuncionamento: 'Segunda a sexta-feira: 08h às 12h e 14h às 18h. Sábado e domingo: fechado.',
  localAtendimento: '',
} as const;

// Orientações exibidas quando uma solicitação é aceita. São instruções de
// procedimento do próprio sistema e podem ser ajustadas pela instituição.
export const ORIENTACOES = {
  retirada: [
    'Informe à equipe responsável o seu nome e o código do exemplar reservado.',
    'Confira o estado de conservação do exemplar no momento da retirada.',
  ],
  entrega: [
    'Leve o livro que você ofereceu na solicitação de troca.',
    'O livro deve estar no estado de conservação informado na solicitação.',
  ],
} as const;

// ---------------------------------------------------------------------------
// Créditos (rodapé)
// ---------------------------------------------------------------------------

// Quando `linkedin` estiver vazio, o rodapé exibe somente o nome.
export const DESENVOLVEDORES: readonly { nome: string; linkedin: string }[] = [
  { nome: 'João Marcos Cruz Ribas', linkedin: 'https://www.linkedin.com/in/joaomarcos-cruz/' },
  { nome: 'Eduardo Nascimento Almeida', linkedin: '' },
];

// ---------------------------------------------------------------------------
// Parâmetros ambientais (página de Resultados)
// ---------------------------------------------------------------------------

// IMPORTANTE: os valores abaixo são PARÂMETROS PROVISÓRIOS, e não dados
// científicos comprovados. Enquanto `validados` for `false`, a página de
// Resultados exibe um aviso de pendência junto às estimativas.
export const PARAMETROS_AMBIENTAIS = {
  // Folhas de papel em um livro reutilizado.
  // Premissa aritmética: livro de referência com 300 páginas; cada folha tem
  // frente e verso, portanto 300 / 2 = 150 folhas.
  folhasPorLivro: 150,

  // Folhas de papel produzidas a partir de uma árvore.
  // Premissa: valor de referência frequentemente citado em materiais de
  // divulgação, ainda SEM fonte validada pelo projeto.
  folhasPorArvore: 8333,

  // Mude para `true` somente depois de validar os dois valores com uma fonte.
  validados: false,
} as const;
