"use client";
import { useEffect } from "react";
import { motion } from "framer-motion";

export default function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <motion.div className="fixed inset-0 z-10 flex items-end justify-center bg-black/70 sm:items-center"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        initial={{ y: 80 }} animate={{ y: 0 }} exit={{ y: 80 }}
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-line bg-stand p-5 sm:rounded-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-score text-2xl font-bold">{title}</h2>
          <button onClick={onClose} className="btn-quiet">Close</button>
        </div>
        {children}
      </motion.div>
    </motion.div>
  );
}
