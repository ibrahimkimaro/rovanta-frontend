"use client";

import React from "react";
import { motion } from "framer-motion";

export default function GlobalLoadingPage() {
  return (
    <div className="flex min-h-[75vh] w-full flex-col items-center justify-center px-6 text-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.25 }}
        className="flex flex-col items-center gap-4"
      >
        <img
          src="/logo.jpg"
          alt="MyRydeLink"
          className="h-16 w-16 rounded-2xl object-cover shadow-xl"
        />
        <div className="space-y-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-400">
            MyRydeLink Mobility
          </p>
          <p className="text-xs font-medium text-neutral-500 dark:text-zinc-400">
            Preparing your workspace…
          </p>
        </div>
        <div className="h-1.5 w-44 overflow-hidden rounded-full bg-neutral-200 dark:bg-zinc-800">
          <motion.div
            initial={{ x: "-100%" }}
            animate={{ x: "100%" }}
            transition={{ repeat: Infinity, duration: 1.1, ease: "easeInOut" }}
            className="h-full w-1/2 rounded-full bg-[#0A0A0A] dark:bg-white"
          />
        </div>
      </motion.div>
    </div>
  );
}
