// Importa todas as specs compiladas; o node:test executa e relata ao final.
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const raiz = process.argv[2];
const arquivos = [];
(function varrer(dir) {
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) varrer(caminho);
    else if (nome.endsWith('.spec.js')) arquivos.push(caminho);
  }
})(raiz);

for (const arquivo of arquivos) {
  await import(pathToFileURL(arquivo).href);
}
