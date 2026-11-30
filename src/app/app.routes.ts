import { Routes } from '@angular/router';
import { administradorGuard, clienteGuard, visitanteGuard } from '../core/guards/autenticado.guard';
import { Admin } from '../pages/admin/admin';
import { Home } from '../pages/home/home';
import { Login } from '../pages/login/login';
import { Results } from '../pages/results/results';

// Rotas da aplicação (registradas com provideRouter em app.config.ts).
// - /login: escolha do perfil; quem já está conectado vai para o próprio painel.
// - /painel: painel do cliente (exige sessão de cliente).
// - /admin: painel administrativo (exige sessão de administrador).
// - /resultados: página pública, acessível sem login.
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: 'login', component: Login, canActivate: [visitanteGuard], title: 'Entrar | ReusaE Campus' },
  { path: 'painel', component: Home, canActivate: [clienteGuard], title: 'Meu painel | ReusaE Campus' },
  { path: 'admin', component: Admin, canActivate: [administradorGuard], title: 'Painel administrativo | ReusaE Campus' },
  { path: 'resultados', component: Results, title: 'Resultados | ReusaE Campus' },
  { path: '**', redirectTo: 'login' },
];
