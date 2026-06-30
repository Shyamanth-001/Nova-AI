import React from 'react';
import { motion } from 'motion/react';
import { BrainCircuit, Play } from 'lucide-react';

export default function MissionControl() {
  return (
    <motion.section 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-slate-900 text-white p-8 rounded-3xl shadow-xl"
    >
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2 bg-indigo-500 rounded-xl">
          <BrainCircuit size={24} />
        </div>
        <h2 className="text-xl font-display font-semibold">AI Mission Control</h2>
      </div>

      <div className="grid grid-cols-2 gap-8">
        <div>
          <p className="text-xs text-slate-400 uppercase tracking-wider mb-1">Recommended Task</p>
          <h3 className="text-2xl font-bold">Refactor API v2</h3>
          <p className="text-slate-300 mt-2 text-sm leading-relaxed">
            Based on your focus patterns and upcoming deadlines, this task provides the highest return on investment for your focus window.
          </p>
        </div>
        
        <div className="space-y-4">
          <div className="flex justify-between items-center bg-slate-800 p-3 rounded-lg">
            <span className="text-slate-400 text-xs uppercase tracking-wider">Confidence</span>
            <span className="font-mono text-emerald-400">98%</span>
          </div>
          <div className="flex justify-between items-center bg-slate-800 p-3 rounded-lg">
            <span className="text-slate-400 text-xs uppercase tracking-wider">Time</span>
            <span className="font-mono text-white">45 mins</span>
          </div>
          <button className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white py-3 rounded-xl font-semibold transition-colors">
            <Play size={18} fill="currentColor" />
            Start Focused Session
          </button>
        </div>
      </div>
    </motion.section>
  );
}
