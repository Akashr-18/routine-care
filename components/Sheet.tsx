"use client";
import { useEffect } from "react";
import { motion } from "framer-motion";
import Icon from "./Icon";

export default function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <motion.div className="fixed inset-0 z-10 flex items-end justify-center bg-black/80 sm:items-center"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        initial={{ y: 80 }} animate={{ y: 0 }} exit={{ y: 80 }}
        className="max-h-[92dvh] w-full max-w-[430px] overflow-y-auto rounded-t-3xl border border-line bg-night p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:rounded-3xl">
        <div className="mb-5 flex items-start justify-between gap-3">
          <h2 className="min-w-0 break-words font-score text-[26px] font-bold uppercase">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="-mt-2 grid size-6 shrink-0 place-items-center rounded-full border-2 border-ball/70">
            <Icon name="close" className="size-4" />
          </button>
        </div>
        {children}
      </motion.div>
    </motion.div>
  );
}
