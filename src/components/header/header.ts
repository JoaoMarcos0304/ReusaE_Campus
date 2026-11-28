import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

/**
 * Cabeçalho compartilhado pelo painel e pela página de resultados.
 * Mostra o usuário conectado (com as iniciais do nome), o link para os
 * resultados e o botão de sair. Para visitantes, mostra o link de entrada.
 */
@Component({
  selector: 'app-header',
  imports: [RouterLink],
  templateUrl: './header.html',
})
export class Header {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly sessao = this.auth.sessao;

  /** Iniciais do primeiro e do último nome (ex.: "Ana Maria Souza" → "AS"). */
  protected readonly iniciais = computed(() => {
    const partes = (this.sessao()?.nome ?? '').trim().split(/\s+/).filter(Boolean);
    if (partes.length === 0) {
      return '';
    }
    const primeira = partes[0].charAt(0);
    const ultima = partes.length > 1 ? partes[partes.length - 1].charAt(0) : '';
    return (primeira + ultima).toUpperCase();
  });

  protected sair(): void {
    this.auth.sair();
    this.router.navigate(['/login']);
  }
}
