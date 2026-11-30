import { Component, input, output } from '@angular/core';

export interface Mensagem {
  tipo: 'sucesso' | 'erro' | 'info';
  texto: string;
}

// Mensagem de retorno após uma operação. Erros são anunciados imediatamente
@Component({
  selector: 'app-aviso',
  template: `
    <div class="aviso aviso--{{ mensagem().tipo }}" [attr.role]="mensagem().tipo === 'erro' ? 'alert' : 'status'">
      <strong aria-hidden="true">{{ mensagem().tipo === 'erro' ? '!' : mensagem().tipo === 'sucesso' ? '✓' : 'i' }}</strong>
      <p>{{ mensagem().texto }}</p>
      <button type="button" class="botao botao--fantasma botao--pequeno" (click)="fechar.emit()">
        Fechar<span class="sr-only"> mensagem</span>
      </button>
    </div>
  `,
  styles: `
    .aviso { align-items: center; }
    p { flex: 1; }
  `,
})
export class Aviso {
  readonly mensagem = input.required<Mensagem>();
  readonly fechar = output<void>();
}
