import React from 'react';
import { motion } from 'motion/react';
import { Target, Zap, Clock, AlertTriangle } from 'lucide-react';

export default function HeroSection() {
  return (
    <motion.section 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100"
    >
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-display font-bold text-slate-900">Good morning, Executive.</h1>
          <p className="text-slate-500 mt-1">Your AI assistant is ready. Today looks productive.</p>
        </div>
        <div className="bg-slate-900 text-white px-4 py-2 rounded-full text-sm font-mono">
          Focus Score: 88
        </div>
      </div>
      
      <div className="grid grid-cols-4 gap-6 mt-8">
        <div className="p-4 bg-slate-50 rounded-2xl">
          <p className="text-xs text-slate-500 uppercase tracking-wider">Success Prob.</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">92%</p>
        </div>
        <div className="p-4 bg-slate-50 rounded-2xl">
          <p className="text-xs text-slate-500 uppercase tracking-wider">Deadline Risk</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 text-emerald-600">Low</p>
        </div>
        <div className="p-4 bg-slate-50 rounded-2xl">
          <p className="text-xs text-slate-500 uppercase tracking-wider">Free Time</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">4.2 hrs</p>
        </div>
        <div className="p-4 bg-indigo-50 rounded-2xl border border-indigo-100">
          <p className="text-xs text-indigo-600 uppercase tracking-wider">Next Task</p>
          <p className="text-sm font-semibold text-slate-900 mt-1 truncate">Refactor API</p>
        </div>
      </div>
    </motion.section>
  );
}
