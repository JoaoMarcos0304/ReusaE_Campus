import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { AuthService } from '../services/auth.service';

// Endereço inicial de cada perfil depois do login.
export function rotaInicial(auth: AuthService): string {
  if (auth.ehAdministrador()) {
    return '/admin';
  }
  return auth.ehCliente() ? '/painel' : '/login';
}

function redirecionar(destino: string): UrlTree {
  return inject(Router).parseUrl(destino);
}

// Painel do cliente: exige uma sessão de cliente. O administrador é levado
// ao painel administrativo; visitantes, à tela de login.
export const clienteGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.ehCliente() ? true : redirecionar(rotaInicial(auth));
};

// Painel administrativo: exige uma sessão de administrador. Um cliente que
// digitar /admin na barra de endereço volta para o próprio painel.
export const administradorGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.ehAdministrador() ? true : redirecionar(rotaInicial(auth));
};

// Impede que quem já está conectado volte para a tela de login.
export const visitanteGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.estaConectado() ? redirecionar(rotaInicial(auth)) : true;
};
