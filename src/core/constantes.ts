/**
 * Constantes de configuração do ReusaE Campus.
 *
 * Tudo o que pode precisar de ajuste (senha de demonstração e parâmetros
 * das estimativas ambientais) fica concentrado aqui, para ser fácil de
 * localizar e alterar.
 */

/**
 * Senha de DEMONSTRAÇÃO do administrador.
 *
 * ATENÇÃO: esta aplicação é acadêmica e não possui backend. A senha fica no
 * código que é enviado ao navegador, portanto qualquer pessoa pode lê-la.
 * Essa validação apenas separa os perfis na interface; ela NÃO oferece
 * segurança de produção.
 */
export const SENHA_ADMINISTRADOR_DEMO = 'admin123';

/**
 * Parâmetros usados nas estimativas da página de Resultados.
 *
 * IMPORTANTE: os valores abaixo são ESTIMATIVAS DE TRABALHO, e não dados
 * científicos comprovados. Eles precisam ser validados (por exemplo, pesando
 * uma amostra dos livros da escola e consultando uma fonte confiável sobre o
 * consumo de madeira na produção de papel) antes de serem divulgados.
 */
export const PARAMETROS_SUSTENTABILIDADE = {
  /**
   * Peso médio estimado de um livro didático, em quilos.
   * Premissa: livro de 300 a 500 páginas pesa algo entre 0,4 kg e 0,8 kg;
   * adotamos 0,5 kg como valor intermediário.
   */
  pesoMedioLivroKg: 0.5,

  /**
   * Quantidade estimada de papel (em kg) produzida a partir de uma árvore.
   * Premissa: valor aproximado, usado apenas para ilustrar o impacto.
   * Deve ser substituído por um valor com fonte antes de ser divulgado.
   */
  papelPorArvoreKg: 60,
} as const;
