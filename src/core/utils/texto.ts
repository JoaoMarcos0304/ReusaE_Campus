// Normaliza um texto para comparação: sem acentos, minúsculo e sem espaços
// repetidos. Ex.: "  Dom  Casmurro " e "dom casmurro" geram a mesma chave.
export function chaveTexto(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

// Chave que identifica uma obra pelo título e pelo autor.
export function chaveObra(titulo: string, autor: string): string {
  return `${chaveTexto(titulo)}|${chaveTexto(autor)}`;
}

// Remove espaços nas pontas e espaços repetidos.
export function limparTexto(valor: unknown, limite = 500): string {
  return typeof valor === 'string' ? valor.trim().replace(/\s+/g, ' ').slice(0, limite) : '';
}

// Iniciais do primeiro e do último nome (ex.: "Ana Maria Souza" → "AS").
export function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) {
    return '';
  }
  const primeira = partes[0].charAt(0);
  const ultima = partes.length > 1 ? partes[partes.length - 1].charAt(0) : '';
  return (primeira + ultima).toUpperCase();
}
