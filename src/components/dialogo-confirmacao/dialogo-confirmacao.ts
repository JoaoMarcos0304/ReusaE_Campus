import { Component, ElementRef, effect, input, output, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';

// Pedido de confirmação exibido pelo componente pai.
export interface PedidoConfirmacao {
  titulo: string;
  mensagem: string;
  textoConfirmar: string;
  perigo?: boolean;
  rotuloJustificativa?: string;
}

// Modal de confirmação baseado no elemento nativo <dialog>, que já oferece foco preso no modal, tecla Esc para fechar e anúncio por leitores de tela.
@Component({
  selector: 'app-dialogo-confirmacao',
  imports: [FormsModule],
  templateUrl: './dialogo-confirmacao.html',
  styleUrl: './dialogo-confirmacao.css',
})
export class DialogoConfirmacao {
  readonly pedido = input<PedidoConfirmacao | null>(null);
  readonly confirmar = output<string>();
  readonly cancelar = output<void>();

  protected justificativa = '';
  private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');

  constructor() {
    effect(() => {
      const elemento = this.dialogo().nativeElement;
      if (this.pedido()) {
        this.justificativa = '';
        if (!elemento.open) {
          elemento.showModal();
        }
      } else if (elemento.open) {
        elemento.close();
      }
    });
  }

  protected aoConfirmar(): void {
    this.confirmar.emit(this.justificativa.trim());
  }

  // Disparado pelo Esc ou pelo botão "Voltar".
  protected aoCancelar(evento?: Event): void {
    evento?.preventDefault();
    this.cancelar.emit();
  }
}
