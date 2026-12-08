import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Vite solo inyecta variables con este prefijo. El nombre completo deja pasar solo esta clave.
  envPrefix: 'GOOGLE_MAPS_API_KEY',
});
