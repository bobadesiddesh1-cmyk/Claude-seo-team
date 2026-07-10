import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' so built asset URLs are relative — required for chrome-extension:// pages
export default defineConfig({
  plugins: [react()],
  base: './',
})
