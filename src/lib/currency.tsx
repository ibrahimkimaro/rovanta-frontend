"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { getCookie, setCookie } from "./cookies";

export type Currency = "TZS" | "USD";
const TZS_PER_USD = 2650;

interface CurrencyCtx {
  currency: Currency;
  setCurrency: (c: Currency) => void;
  formatPrice: (amountTzs: number) => string;
}

const CurrencyContext = createContext<CurrencyCtx>({
  currency: "TZS",
  setCurrency: () => {},
  formatPrice: (n) => `TZS ${n.toLocaleString()}`,
});

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = useState<Currency>("TZS");

  useEffect(() => {
    const saved = getCookie("rovanta_currency") || window.localStorage.getItem("rovanta_currency");
    if (saved === "TZS" || saved === "USD") setCurrencyState(saved);
  }, []);

  const setCurrency = (c: Currency) => {
    setCurrencyState(c);
    window.localStorage.setItem("rovanta_currency", c);
    setCookie("rovanta_currency", c, 365);
  };

  const formatPrice = (amountTzs: number) => {
    if (currency === "USD") {
      const usd = Math.round(amountTzs / TZS_PER_USD);
      return `$${usd.toLocaleString()}`;
    }
    return `TZS ${Math.round(amountTzs).toLocaleString()}`;
  };

  return (
    <CurrencyContext.Provider value={{ currency, setCurrency, formatPrice }}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  return useContext(CurrencyContext);
}
