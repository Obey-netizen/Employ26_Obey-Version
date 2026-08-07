/** @type {import('next').NextConfig} */
// 把 /api/* 反向代理到本机 FastAPI（127.0.0.1:8000），
// 实现浏览器同源、免 CORS，且后端地址不出现在前端代码里。
const BACKEND = process.env.DASHBOARD_API_ORIGIN || "http://127.0.0.1:8000";

const nextConfig = {
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${BACKEND}/api/:path*` }];
  },
};

export default nextConfig;
