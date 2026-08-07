// frontend/components/ui/select.tsx
"use client";

import { cn } from "@/lib/utils";

export interface SelectOption {
  label: string;
  value: string;
}

// 原生 <select> 的 Tailwind 封装；空值选项表示「全部」（不引入新依赖）。
export function Select({
  label,
  value,
  options,
  placeholder = "全部",
  onChange,
  className,
}: {
  label: string;
  value: string;
  options: SelectOption[];
  placeholder?: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <label className={cn("flex flex-col gap-1 text-sm", className)}>
      <span className="text-muted-foreground">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 rounded-md border bg-background px-2 text-sm"
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
