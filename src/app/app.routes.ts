import { Routes } from '@angular/router';
import { autenticadoGuard, visitanteGuard } from '../core/guards/autenticado.guard';
import { Home } from '../pages/home/home';
import { Login } from '../pages/login/login';
import { Results } from '../pages/results/results';

/**
 * Rotas da aplicação (registradas com provideRouter em app.config.ts).
 *
 * - /login: escolha do perfil; quem já está conectado vai direto ao painel.
 * - /painel: exige sessão ativa (cliente ou administrador).
 * - /resultados: página pública, acessível sem login.
 */
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: 'login', component: Login, canActivate: [visitanteGuard], title: 'Entrar | ReusaE Campus' },
  { path: 'painel', component: Home, canActivate: [autenticadoGuard], title: 'Painel | ReusaE Campus' },
  { path: 'resultados', component: Results, title: 'Resultados | ReusaE Campus' },
  { path: '**', redirectTo: 'login' },
];
