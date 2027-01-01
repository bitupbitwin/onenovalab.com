import path from 'node:path';
import { demoAllowed } from './src/features/demo/policy';
import type { NextConfig } from 'next';
import { HIDDEN_LEARN_MODULES } from './src/features/learn/hidden-modules';

const includeDemo = demoAllowed(process.env.NEXT_PUBLIC_COMMUNITY_DEMO, process.env.NEXT_PUBLIC_SITE_ENV);
const fixtures = '@/features/community/rehearsal';
const emptyFixtures = './src/features/community/empty-rehearsal.ts';

const nextConfig: NextConfig = {
  // Exclude seed data from both client and server graphs, including PWA chunks.
  webpack(config, { webpack }) {
    // Replace before tsconfig's @/* resolver can load the real module.
    if (!includeDemo) {
      config.plugins.push(new webpack.NormalModuleReplacementPlugin(
        /^@\/features\/community\/rehearsal$/, path.resolve(__dirname, emptyFixtures),
      ));
    }
    return config;
  },
  turbopack: { resolveAlias: includeDemo ? {} : { [fixtures]: emptyFixtures } },
  // standalone 产出只含运行时所需文件，运行镜像不含 node_modules 全量与构建工具。
  // 这是 300 MB 容器限额下能跑起来的前提（技术实施方案 §5.5、ADR-0003）。
  output: 'standalone',
  outputFileTracingIncludes: {
    '/learn-modules/*/*': ['./private/learn-modules/**/*'],
  },

  reactStrictMode: true,
  poweredByHeader: false,

  // 构建期不跳过校验：类型或 lint 错误必须让构建失败，而不是带病上线
  typescript: { ignoreBuildErrors: false },
  eslint: { ignoreDuringBuilds: false },

  images: {
    formats: ['image/avif', 'image/webp'],
  },

  // Trust remains in an opaque-origin sandbox. Its public words/audio/sprite
  // assets need CORS for XHR and WebGL; this grants no access to site data.
  async headers() {
    return [{
      source: '/learn-modules/evolution-of-trust/:path*',
      headers: [{ key: 'Access-Control-Allow-Origin', value: '*' }],
    }];
  },

  // 下线的学习模块：静态文件在 public/ 下，从列表摘掉挡不住直达地址。
  // Next 先处理重定向、后查 public/ 文件，所以这里能把整个目录挡住。
  // 临时重定向（不是 308），恢复模块后浏览器不会还记着旧跳转。
  async redirects() {
    return [
      { source: '/products/fresh-parents', destination: '/tools/fresh-parents', permanent: false },
      { source: '/tools-static/squoosh/editor', destination: '/tools-static/squoosh/index.html', permanent: false }, ...HIDDEN_LEARN_MODULES.map((slug) => ({
      source: `/learn-modules/${slug}/:path*`,
      destination: '/learn',
      permanent: false,
    }))];
  },

  // 只在本地开发生效：把 /api 转给本机直接运行的后端（DEV_API_ORIGIN，如 http://localhost:5080），
  // 便于联调站长登录与进度同步。生产由 Nginx 转发 /api，这里返回空表。
  async rewrites() {
    const devApi = process.env.NODE_ENV === 'development' ? process.env.DEV_API_ORIGIN : undefined;
    return devApi ? [{ source: '/api/:path*', destination: `${devApi}/api/:path*` }] : [];
  },

  experimental: {
    // 服务端 Action 体积上限，防止意外的大 payload 打爆内存
    serverActions: { bodySizeLimit: '2mb' },
  },
};

export default nextConfig;
