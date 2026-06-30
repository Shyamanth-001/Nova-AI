import React from 'react';
import { motion } from 'motion/react';

export default function Hero({ greeting, stats }: { greeting: string, stats: any }) {
  return (
    <motion.header 
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white/80 backdrop-blur-xl border border-white/20 rounded-3xl p-8 shadow-sm flex justify-between items-center"
    >
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">{greeting}</h1>
        <p className="text-slate-500 mt-1">Your AI Executive Assistant is ready.</p>
      </div>
      <div className="flex gap-4">
        {stats.map((stat: any, i: number) => (
          <div key={i} className="bg-slate-50 border border-slate-100 rounded-2xl p-4 min-w-[120px]">
            <p className="text-xs text-slate-400 font-medium">{stat.label}</p>
            <p className="text-xl font-bold text-slate-900">{stat.value}</p>
          </div>
        ))}
      </div>
    </motion.header>
  );
}
