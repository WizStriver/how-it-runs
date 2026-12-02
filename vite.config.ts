import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

import { watchContent } from './scripts/content-watch'

export default defineConfig({ base: './', build: { manifest: true }, plugins: [react(), watchContent()] })
