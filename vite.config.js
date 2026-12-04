import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { phoneBridge } from './server/phoneBridge.js';

/**
 * Sandbox host/origin allowlisting.
 * The preview proxy forwards Host: <port>-<sandbox id>.<BASE44_SANDBOX_HOST_DOMAIN>,
 * so we extend the allowlist with that domain's wildcard while running in preview mode.
 */
const sandboxDomain = process.env.BASE44_SANDBOX_HOST_DOMAIN;
const previewMode = process.env.BASE44_PREVIEW_MODE === '1';

export default defineConfig({
  plugins: [react(), phoneBridge()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    allowedHosts: previewMode && sandboxDomain ? [`.${sandboxDomain}`] : undefined,
    hmr: previewMode ? { protocol: 'wss', clientPort: 443 } : undefined,
  },
});
