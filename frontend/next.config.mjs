const apiOrigin = process.env.USAGE_API_ORIGIN ?? 'http://127.0.0.1:3001';

export default {
  devIndicators: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
  async rewrites() {
    return [{ source: '/api/usage', destination: `${apiOrigin}/api/usage` }];
  }
};
