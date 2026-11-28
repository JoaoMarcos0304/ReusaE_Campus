import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** Componente raiz: apenas exibe a página da rota atual. */
@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {}
