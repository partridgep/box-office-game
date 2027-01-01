import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { movieOpenGraphPlugin } from './vite-plugin-movie-og'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), movieOpenGraphPlugin()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:5005',
        changeOrigin: true,
      },
    },
  },
})
