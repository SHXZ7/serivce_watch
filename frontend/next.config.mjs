import { fileURLToPath } from 'node:url';
const apiOrigin = process.env.USAGE_API_ORIGIN;
const repositoryRoot = fileURLToPath(new URL('../', import.meta.url));
const buildRoot = process.env.NEXT_PRIVATE_OUTPUT_TRACE_ROOT ?? repositoryRoot;

export default {
  devIndicators: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
  turbopack: { root: buildRoot },
  outputFileTracingRoot: buildRoot,
  async rewrites() {
    if (!apiOrigin) return [];
    return {
      beforeFiles: [{ source: '/api/usage', destination: `${apiOrigin}/api/usage` }]
    };
  }
};
