"use client";

import React from "react";
import { motion } from "framer-motion";
import { BrandLogo } from "@/components/BrandLogo";

export default function GlobalLoadingPage() {
  return (
    <div className="flex min-h-[75vh] w-full flex-col items-center justify-center px-6 text-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.25 }}
        className="flex flex-col items-center gap-5"
      >
        <BrandLogo size="lg" />
        <p className="text-xs font-medium text-neutral-500 dark:text-zinc-400">
          Preparing your workspace…
        </p>
        <div className="h-1.5 w-44 overflow-hidden rounded-full bg-neutral-200 dark:bg-zinc-800">
          <motion.div
            initial={{ x: "-100%" }}
            animate={{ x: "100%" }}
            transition={{ repeat: Infinity, duration: 1.1, ease: "easeInOut" }}
            className="h-full w-1/2 rounded-full bg-[#E84D25]"
          />
        </div>
      </motion.div>
    </div>
  );
}
