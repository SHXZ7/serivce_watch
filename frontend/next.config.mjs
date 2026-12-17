import { fileURLToPath } from 'node:url';

const apiOrigin = process.env.USAGE_API_ORIGIN;
const repositoryRoot = fileURLToPath(new URL('../', import.meta.url));

export default {
  devIndicators: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
  turbopack: { root: repositoryRoot },
  outputFileTracingRoot: repositoryRoot,
  async rewrites() {
    if (!apiOrigin) return [];
    return {
      beforeFiles: [{ source: '/api/usage', destination: `${apiOrigin}/api/usage` }]
    };
  }
};
