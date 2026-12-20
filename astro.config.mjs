import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwind from '@astrojs/tailwind';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  // Dominio de producción: lo usan la URL canónica, Open Graph y el sitemap.
  site: 'https://shapeandcode.agency',
  integrations: [react(), tailwind({ applyBaseStyles: false }), sitemap()],

  // Las imágenes se optimizan con `astro:assets` a través de `<Img>`
  // (`src/components/Img.astro`). El formato y la calidad se deciden allí y en
  // `src/config/imagePresets.ts`, no aquí: esto es solo el motor.
  image: {
    service: {
      entrypoint: 'astro/assets/services/sharp',
    },
    // Si algún día entran imágenes remotas (CMS, CDN), se autorizan aquí:
    // domains: ['ejemplo.com'],
  },
});
