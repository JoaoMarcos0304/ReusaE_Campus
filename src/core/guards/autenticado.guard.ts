import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

// Protege o painel: só entra quem tiver uma sessão ativa (cliente ou administrador). Os demais são levados para a tela de login.
export const autenticadoGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.estaConectado() ? true : inject(Router).createUrlTree(['/login']);
};

// Impede que quem já está conectado volte para a tela de login.
export const visitanteGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.estaConectado() ? inject(Router).createUrlTree(['/painel']) : true;
};
