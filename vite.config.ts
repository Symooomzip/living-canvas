import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.dev.vars*', '**/worker/**'] },
    port: Number(process.env.PORT) || 5173,
    strictPort: false,
    // Lets a temporary Cloudflare tunnel link (npx cloudflared tunnel --url ...) reach the dev server.
    allowedHosts: ['.trycloudflare.com'],
  },
})
