import { Component, computed, effect, input, signal } from '@angular/core';

export const CAPA_PADRAO = 'assets/images/books/capa-padrao.png';

// Capa de um livro em proporção vertical.
// Se o endereço estiver vazio ou a imagem não carregar a capa padrão local com o símbolo oficial é exibida no lugar.
@Component({
  selector: 'app-capa-livro',
  templateUrl: './capa-livro.html',
  styleUrl: './capa-livro.css',
})
export class CapaLivro {
  readonly url = input('');
  readonly titulo = input.required<string>();

  private readonly falhou = signal(false);

  protected readonly usarPadrao = computed(() => !this.url() || this.falhou());
  protected readonly origem = computed(() => (this.usarPadrao() ? CAPA_PADRAO : this.url()));
  protected readonly descricao = computed(() =>
    this.usarPadrao() ? `Capa padrão do ReusaE Campus para "${this.titulo()}"` : `Capa do livro "${this.titulo()}"`,
  );

  constructor() {
    effect(() => {
      this.url();
      this.falhou.set(false);
    });
  }

  protected aoFalhar(): void {
    this.falhou.set(true);
  }
}
