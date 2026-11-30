import { Component, computed, effect, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DadosLivro, ESTADOS_CONSERVACAO, EstadoConservacao } from '../../core/models/livro.model';
import { validarUrlImagem } from '../../core/utils/imagem-url';
import { CapaLivro } from '../capa-livro/capa-livro';

// Dados que o pai envia para editar um exemplar.
export interface EdicaoLivro {
  exemplarId: string;
  codigo: string;
  dados: DadosLivro;
}

interface CamposFormulario {
  titulo: string;
  autor: string;
  categoria: string;
  descricao: string;
  imagemUrl: string;
  estado: EstadoConservacao | '';
  observacao: string;
}

function vazio(): CamposFormulario {
  return { titulo: '', autor: '', categoria: '', descricao: '', imagemUrl: '', estado: '', observacao: '' };
}

// Formulário de cadastro/edição de livros do administrador.
// Recebe o livro em edição por `input()` e devolve os dados por `output()`;
// a gravação fica a cargo do pai, que chama o BibliotecaService.
@Component({
  selector: 'app-formulario-livro',
  imports: [FormsModule, CapaLivro],
  templateUrl: './formulario-livro.html',
  styleUrl: './formulario-livro.css',
})
export class FormularioLivro {
  readonly edicao = input<EdicaoLivro | null>(null);
  readonly categorias = input<string[]>([]);

  readonly salvar = output<DadosLivro>();
  readonly cancelar = output<void>();

  protected readonly estados = ESTADOS_CONSERVACAO;
  protected form: CamposFormulario = vazio();
  protected readonly tentouEnviar = signal(false);

  // Endereço usado na prévia da capa (só é atualizado ao sair do campo).
  protected readonly previa = signal('');
  protected readonly erroImagem = signal('');
  protected readonly emEdicao = computed(() => this.edicao() !== null);

  constructor() {
    // Ao receber um livro para edição, o formulário é preenchido; quando a
    // edição termina (null), o formulário volta a ficar vazio.
    effect(() => {
      const edicao = this.edicao();
      this.form = edicao ? { ...edicao.dados } : vazio();
      this.tentouEnviar.set(false);
      this.atualizarPrevia();
    });
  }

  protected atualizarPrevia(): void {
    const resultado = validarUrlImagem(this.form.imagemUrl);
    this.erroImagem.set(resultado.valida ? '' : (resultado.erro ?? ''));
    this.previa.set(resultado.valida ? resultado.url : '');
    if (resultado.valida && resultado.url && resultado.url !== this.form.imagemUrl) {
      this.form.imagemUrl = resultado.url;
    }
  }

  protected enviar(valido: boolean | null): void {
    this.tentouEnviar.set(true);
    this.atualizarPrevia();
    if (!valido || this.erroImagem() || !this.form.estado) {
      return;
    }
    this.salvar.emit({ ...this.form, estado: this.form.estado });
  }

  // Chamado pelo pai depois de um cadastro bem-sucedido.
  limpar(): void {
    this.form = vazio();
    this.tentouEnviar.set(false);
    this.previa.set('');
    this.erroImagem.set('');
  }
}
