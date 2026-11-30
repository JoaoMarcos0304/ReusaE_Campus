import { Component, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Header } from '../../components/header/header';
import { PARAMETROS_AMBIENTAIS } from '../../core/constantes';
import { AuthService } from '../../core/services/auth.service';
import { BibliotecaService } from '../../core/services/biblioteca.service';

// Página pública de resultados (rota /resultados).
// Os indicadores vêm do `computed` do BibliotecaService, calculado a partir
// das operações concluídas. Quando o administrador confirma a conclusão de
// uma nova operação, os números mudam sozinhos.
@Component({
  imports: [DecimalPipe, RouterLink, Header],
  selector: 'app-results',
  styleUrl: './results.css',
  templateUrl: './results.html',
})

export class Results {
  private readonly biblioteca = inject(BibliotecaService);

  protected readonly indicadores = this.biblioteca.indicadores;
  protected readonly parametros = PARAMETROS_AMBIENTAIS;
  protected readonly conectado = inject(AuthService).estaConectado;
}
