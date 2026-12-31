import { defineConfig } from 'vite';
import { latestVersion } from '../scripts/changelog.mjs';

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(latestVersion()) },
});
