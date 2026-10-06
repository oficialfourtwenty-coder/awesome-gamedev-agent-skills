import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // relative asset paths: the build works from any folder / sub-path
  build: { chunkSizeWarningLimit: 3000 }, // Rapier ships its WASM inline (~2 MB)
});
