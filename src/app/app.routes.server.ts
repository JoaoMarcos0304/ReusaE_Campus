import { RenderMode, ServerRoute } from '@angular/ssr';

/**
 * Todos os dados do ReusaE Campus ficam no localStorage, que só existe no
 * navegador. Por isso as páginas são renderizadas no cliente (navegador):
 * se fossem pré-renderizadas no servidor, o HTML gerado não teria os dados
 * do usuário nem a sessão atual.
 */
export const serverRoutes: ServerRoute[] = [
  {
    path: '**',
    renderMode: RenderMode.Client
  }
];
