/** @type {import('next').NextConfig} */
// 把 /api/* 反向代理到 v0.3 FastAPI（127.0.0.1:8010），
// 实现浏览器同源、免 CORS，且后端地址不出现在前端代码里。
const BACKEND = process.env.DASHBOARD_API_ORIGIN || "http://127.0.0.1:8010";

const nextConfig = {
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${BACKEND}/api/:path*` }];
  },
};

export default nextConfig;
