import React, { createContext, useContext, useState } from "react";

type CompareCtx = {
  ids: string[];
  toggle: (id: string) => void;
  clear: () => void;
};

const Ctx = createContext<CompareCtx | undefined>(undefined);

export function CompareProvider({ children }: { children: React.ReactNode }) {
  const [ids, setIds] = useState<string[]>([]);

  const toggle = (id: string) => {
    setIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return prev;
      return [...prev, id];
    });
  };

  const clear = () => setIds([]);

  return <Ctx.Provider value={{ ids, toggle, clear }}>{children}</Ctx.Provider>;
}

export function useCompare() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useCompare must be used within CompareProvider");
  return ctx;
}
