import { defineConfig } from '@vite-pwa/assets-generator/config'

const TEAL = '#0F766E'

// One SVG -> 192/512 "any", 512 maskable, 180 apple-touch-icon. All opaque teal.
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    transparent: {
      sizes: [192, 512],
      favicons: [],
      padding: 0,
      resizeOptions: { background: TEAL, fit: 'contain' },
    },
    maskable: {
      sizes: [512],
      padding: 0.2,
      resizeOptions: { background: TEAL, fit: 'contain' },
    },
    apple: {
      sizes: [180],
      padding: 0,
      resizeOptions: { background: TEAL, fit: 'contain' },
    },
  },
  images: ['public/icon.svg'],
})
