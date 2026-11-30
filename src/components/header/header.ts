import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { rotaInicial } from '../../core/guards/autenticado.guard';
import { AuthService } from '../../core/services/auth.service';
import { iniciais } from '../../core/utils/texto';

// Cabeçalho compartilhado pelos painéis e pela página de resultados.
// Mostra a logo horizontal oficial, o usuário conectado (com avatar) e os
// links de navegação. Para visitantes, mostra o link de entrada.
@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './header.html',
  styleUrl: './header.css',
})
export class Header {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly sessao = this.auth.sessao;
  protected readonly ehAdministrador = this.auth.ehAdministrador;

  protected readonly rotaPainel = computed(() => {
    this.sessao();
    return rotaInicial(this.auth);
  });

  // Administrador: avatar com a letra "A". Cliente: iniciais do nome.
  protected readonly avatar = computed(() =>
    this.ehAdministrador() ? 'A' : iniciais(this.sessao()?.nome ?? ''),
  );

  protected sair(): void {
    this.auth.sair();
    this.router.navigate(['/login']);
  }
}
