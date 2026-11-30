import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Footer } from '../components/footer/footer';

@Component({
  imports: [RouterOutlet, Footer],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected pularParaConteudo(evento: Event): void {
    evento.preventDefault();
    const principal = document.getElementById('conteudo');
    principal?.focus();
    principal?.scrollIntoView();
  }
}
