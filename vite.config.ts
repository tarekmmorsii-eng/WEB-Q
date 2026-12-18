import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { webTafsirAssets } from './scripts/web-tafsir-assets';
import { webIrabAssets } from './scripts/web-irab-assets';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    base: '/',
    server: {
      port: 5174,
      host: '0.0.0.0',
    },
    plugins: [react(), webTafsirAssets(), webIrabAssets()],
    esbuild: {
      drop: ['console', 'debugger'],
    },
    define: {
      'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
      dedupe: ['react', 'react-dom']
    },
    build: {
      outDir: 'dist',
      assetsDir: 'assets',
      sourcemap: false,
      minify: 'esbuild',
      target: 'esnext',
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom'],
            'vendor-ui': ['lucide-react', 'clsx'],
            'vendor-swiper': ['swiper'],
            'vendor-firebase': ['firebase/app', 'firebase/messaging'],
          }
        }
      }
    }
  };
});
