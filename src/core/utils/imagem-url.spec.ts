import { validarUrlImagem } from './imagem-url';

describe('validarUrlImagem', () => {
  it('aceita campo vazio (capa padrão)', () => {
    expect(validarUrlImagem('  ')).toEqual({ valida: true, url: '' });
  });

  it('aceita endereço https', () => {
    const r = validarUrlImagem('https://exemplo.com/capas/livro.jpg');
    expect(r.valida).toBe(true);
    expect(r.url).toBe('https://exemplo.com/capas/livro.jpg');
  });

  it('recusa http, javascript: e data:', () => {
    expect(validarUrlImagem('http://exemplo.com/a.jpg').valida).toBe(false);
    expect(validarUrlImagem('javascript:alert(1)').valida).toBe(false);
    expect(validarUrlImagem('data:image/png;base64,AAAA').valida).toBe(false);
  });

  it('recusa texto que não é endereço', () => {
    expect(validarUrlImagem('capa do livro').valida).toBe(false);
  });

  it('recusa página de resultados do Google', () => {
    const r = validarUrlImagem('https://www.google.com/search?q=dom+casmurro&tbm=isch');
    expect(r.valida).toBe(false);
    expect(r.erro).toContain('Google');
  });

  it('extrai o endereço real de um link "imgres" do Google Imagens', () => {
    const real = 'https://exemplo.com/capa.png';
    const r = validarUrlImagem(`https://www.google.com/imgres?imgurl=${encodeURIComponent(real)}&imgrefurl=x`);
    expect(r).toEqual({ valida: true, url: real });
  });

  it('recusa endereço com usuário e senha', () => {
    expect(validarUrlImagem('https://user:senha@exemplo.com/a.jpg').valida).toBe(false);
  });
});
