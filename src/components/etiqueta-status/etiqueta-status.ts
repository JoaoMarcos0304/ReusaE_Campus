import { Component, computed, input } from '@angular/core';
import { Disponibilidade, ROTULOS_DISPONIBILIDADE } from '../../core/models/livro.model';
import { ROTULOS_STATUS, StatusSolicitacao } from '../../core/models/solicitacao.model';

type Valor = StatusSolicitacao | Disponibilidade;

const ROTULOS: Record<Valor, string> = { ...ROTULOS_STATUS, ...ROTULOS_DISPONIBILIDADE };

// Símbolos que acompanham a cor: o status nunca depende só da cor.
const SIMBOLOS: Record<Valor, string> = {
  pendente: '◔',
  aceita: '✓',
  recusada: '✕',
  cancelada: '⊘',
  concluida: '✔',
  disponivel: '●',
  reservado: '◐',
  indisponivel: '○',
};

// Etiqueta de status de uma solicitação ou da disponibilidade de um exemplar.
@Component({
  selector: 'app-etiqueta-status',
  template: `<span class="etiqueta etiqueta--{{ valor() }}">
    <span class="etiqueta_simbolo" aria-hidden="true">{{ simbolo() }}</span>{{ rotulo() }}
  </span>`,
})
export class EtiquetaStatus {
  readonly valor = input.required<Valor>();

  protected readonly rotulo = computed(() => ROTULOS[this.valor()]);
  protected readonly simbolo = computed(() => SIMBOLOS[this.valor()]);
}
