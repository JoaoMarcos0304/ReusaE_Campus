import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DESENVOLVEDORES } from '../../core/constantes';

@Component({
  selector: 'app-footer',
  imports: [RouterLink],
  templateUrl: './footer.html',
  styleUrl: './footer.css',
})
export class Footer {
  protected readonly desenvolvedores = DESENVOLVEDORES;
  protected readonly ano = new Date().getFullYear();
}
