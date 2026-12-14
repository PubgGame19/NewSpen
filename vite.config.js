import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import geminiHandler from './api/gemini.js'

/**
 * Serves the Vercel function at /api/gemini during `npm run dev`,
 * so local development uses the same server-side AI path as production.
 */
function geminiDevServer() {
  return {
    name: 'spenance-gemini-dev-server',
    configureServer(server) {
      server.middlewares.use('/api/gemini', (req, res) => {
        Promise.resolve(geminiHandler(req, res)).catch((error) => {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ error: 'server_error', message: error?.message || 'Failed.' }))
        })
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  // Server-side variables (no VITE_ prefix) must reach the local function.
  const env = loadEnv(mode, process.cwd(), '')
  for (const [key, value] of Object.entries(env)) {
    if (process.env[key] === undefined) process.env[key] = value
  }

  return {
    plugins: [react(), tailwindcss(), geminiDevServer()],
    server: {
      port: 5179,
      strictPort: false,
      open: false,
    },
    build: {
      rollupOptions: {
        output: {
          // Keep the vendor bundles cache-friendly and under the warn limit
          manualChunks: {
            react: ['react', 'react-dom', 'react-router-dom'],
            charts: ['recharts'],
            icons: ['lucide-react'],
            firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
            markdown: ['react-markdown'],
          },
        },
      },
    },
  }
})
