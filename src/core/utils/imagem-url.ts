export interface ResultadoUrlImagem {
  valida: boolean;
  url: string;
  erro?: string;
}

const HOSTS_GOOGLE = /(^|\.)google\.[a-z.]+$/i;

export function validarUrlImagem(valor: string): ResultadoUrlImagem {
  const texto = valor.trim();
  if (!texto) {
    return { valida: true, url: '' };
  }
  if (texto.length > 2000) {
    return { valida: false, url: '', erro: 'O endereço da imagem é longo demais.' };
  }

  let endereco: URL;
  try {
    endereco = new URL(texto);
  } catch {
    return {
      valida: false,
      url: '',
      erro: 'Endereço de imagem inválido. Cole o link completo, começando com https://',
    };
  }

  if (HOSTS_GOOGLE.test(endereco.hostname)) {
    const imgurl = endereco.searchParams.get('imgurl');
    if (endereco.pathname.startsWith('/imgres') && imgurl) {
      return validarUrlImagem(imgurl);
    }
    return {
      valida: false,
      url: '',
      erro:
        'Este link é de uma página do Google, não de uma imagem. Abra a imagem, use "Abrir imagem em nova guia" e copie o endereço dessa guia.',
    };
  }

  if (endereco.protocol !== 'https:') {
    return { valida: false, url: '', erro: 'Use um endereço de imagem seguro, iniciado por https://' };
  }
  if (endereco.username || endereco.password) {
    return { valida: false, url: '', erro: 'O endereço da imagem não pode conter usuário ou senha.' };
  }

  return { valida: true, url: endereco.href };
}
