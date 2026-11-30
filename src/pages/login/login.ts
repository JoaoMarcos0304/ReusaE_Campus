import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { rotaInicial } from '../../core/guards/autenticado.guard';
import { PerfilUsuario } from '../../core/models/usuario.model';
import { AuthService } from '../../core/services/auth.service';

// Tela de login: o usuário escolhe "Sou cliente" ou "Sou administrador" e
// preenche o formulário correspondente.
@Component({
  imports: [FormsModule, RouterLink],
  selector: 'app-login',
  styleUrl: './login.css',
  templateUrl: './login.html',
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  // Perfil escolhido; `null` enquanto o usuário ainda não escolheu.
  protected readonly perfilEscolhido = signal<PerfilUsuario | null>(null);
  protected readonly erro = signal('');
  // Evita envios repetidos enquanto a senha é verificada.
  protected readonly processando = signal(false);

  // Campos ligados aos formulários com [(ngModel)].
  protected nome = '';
  protected telefone = '';
  protected senha = '';

  protected escolherPerfil(perfil: PerfilUsuario): void {
    this.perfilEscolhido.set(perfil);
    this.erro.set('');
    this.senha = '';
  }

  protected entrarComoCliente(): void {
    const resultado = this.auth.entrarComoCliente(this.nome, this.telefone);
    this.concluirEntrada(resultado.sucesso, resultado.mensagem);
  }

  protected async entrarComoAdministrador(): Promise<void> {
    if (this.processando()) {
      return;
    }
    this.processando.set(true);
    try {
      const resultado = await this.auth.entrarComoAdministrador(this.senha);
      this.senha = '';
      this.concluirEntrada(resultado.sucesso, resultado.mensagem);
    } finally {
      this.processando.set(false);
    }
  }

  private concluirEntrada(sucesso: boolean, mensagem: string): void {
    if (!sucesso) {
      this.erro.set(mensagem);
      return;
    }
    this.erro.set('');
    this.router.navigateByUrl(rotaInicial(this.auth));
  }
}
