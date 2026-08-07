"use client";

import { SWRConfig } from "swr";

export function SWRProvider({ children }: { children: React.ReactNode }) {
  return (
    <SWRConfig
      value={{
        revalidateOnFocus: false,
        revalidateOnReconnect: false,
        revalidateIfStale: false,
        dedupingInterval: 600_000, // 10 分钟内不重复请求
        errorRetryCount: 2,
        focusThrottleInterval: 60_000,
      }}
    >
      {children}
    </SWRConfig>
  );
}
