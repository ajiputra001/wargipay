"use client";

import { useCallback, useEffect, useState } from "react";

export function useRecentNumbers(key: string, max = 4) {
  const [numbers, setNumbers] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(`wgp-recent-${key}`);
      if (raw) setNumbers((JSON.parse(raw) as string[]).slice(0, max));
    } catch {
      setNumbers([]);
    }
  }, [key, max]);

  const add = useCallback(
    (value: string) => {
      const clean = value.trim();
      if (!clean) return;
      setNumbers((current) => {
        const next = [clean, ...current.filter((item) => item !== clean)].slice(0, max);
        try {
          localStorage.setItem(`wgp-recent-${key}`, JSON.stringify(next));
        } catch {
          // Local storage may be unavailable in private mode.
        }
        return next;
      });
    },
    [key, max]
  );

  return { numbers, add };
}
