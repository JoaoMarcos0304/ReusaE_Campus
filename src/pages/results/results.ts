import { Component, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Header } from '../../components/header/header';
import { PARAMETROS_SUSTENTABILIDADE } from '../../core/constantes';
import { BibliotecaService } from '../../core/services/biblioteca.service';

/**
 * Página pública de resultados (rota /resultados).
 *
 * Os indicadores vêm do `computed` do BibliotecaService, calculado a partir
 * do histórico de transações confirmadas. Quando o administrador confirma
 * uma nova operação, os números mudam sozinhos.
 */
@Component({
  imports: [DecimalPipe, Header],
  selector: 'app-results',
  styleUrl: './results.css',
  templateUrl: './results.html',
})
export class Results {
  private readonly biblioteca = inject(BibliotecaService);

  protected readonly indicadores = this.biblioteca.indicadores;
  protected readonly parametros = PARAMETROS_SUSTENTABILIDADE;
}
