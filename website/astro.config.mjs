import { defineConfig } from 'astro/config'

export default defineConfig({
  site: 'https://simplefest.app',
  // The CSS is a few KB: inline it so first paint does not wait for another request.
  build: { inlineStylesheets: 'always' },
})
