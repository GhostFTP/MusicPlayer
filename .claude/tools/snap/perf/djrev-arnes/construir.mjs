// DJRev / ARNES: construye djrev-arnes/ con el vite y el plugin de React DEL WORKTREE (music-client/node_modules; ninguna
// dependencia nueva) hacia djrev-arnes/salida/ (ignorada por git: .gitignore de esta carpeta). NUNCA escribe en
// music-client/dist (lo sirve el vite preview del runner, en el puerto web que elige; el 4310 de Oscar es el Vite de desarrollo y no usa dist) y no abre puertos: solo build. Lo llama dj-func (caso ar*).
// -> { salida, ms, modulos: [rutas absolutas de cada modulo que entro al bundle] }
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
export const RAIZ = join(AQUI, '..', '..', '..', '..', '..');
export const SALIDA = join(AQUI, 'salida');
const MC = join(RAIZ, 'music-client');

export async function construirArnes() {
  const t0 = Date.now();
  const { build } = await import(pathToFileURL(join(MC, 'node_modules', 'vite', 'dist', 'node', 'index.js')).href);
  const { default: react } = await import(pathToFileURL(join(MC, 'node_modules', '@vitejs', 'plugin-react', 'dist', 'index.js')).href);
  const res = await build({
    configFile: false, envFile: false, root: AQUI, base: '/', logLevel: 'silent', publicDir: false,
    plugins: [react()],
    // react y react-dom del worktree: desde esta carpeta no hay node_modules que los resuelva.
    resolve: { alias: [{ find: 'react-dom', replacement: join(MC, 'node_modules', 'react-dom') }, { find: 'react', replacement: join(MC, 'node_modules', 'react') }] },
    build: { outDir: SALIDA, emptyOutDir: true, write: true, reportCompressedSize: false, rollupOptions: { input: join(AQUI, 'index.html') } },
  });
  const salidas = (Array.isArray(res) ? res : [res]).flatMap((r) => r.output ?? []);
  const modulos = [...new Set(salidas.filter((o) => o.type === 'chunk').flatMap((o) => Object.keys(o.modules ?? {})))];
  return { salida: SALIDA, ms: Date.now() - t0, modulos };
}
