import React from 'react';
import { motion } from 'motion/react';
import { Clock, AlertTriangle, Zap, Play } from 'lucide-react';

export default function TaskCard({ task, onStart }: { task: any, onStart: () => void }) {
  return (
    <motion.div 
      whileHover={{ y: -4, shadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1)' }}
      className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm transition-all"
    >
      <div className="flex justify-between items-start mb-4">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">{task.title}</h3>
          <p className="text-sm text-slate-500 mt-1">AI Reasoning: {task.aiReasoning || 'Optimized for focus'}</p>
        </div>
        <div className="text-right">
          <span className="text-2xl font-bold text-indigo-600">{task.priorityScore}%</span>
          <p className="text-xs text-slate-400">AI Priority</p>
        </div>
      </div>
      
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <Clock className="w-4 h-4 text-indigo-400" />
          <span>{task.estimatedMinutes || 30} mins</span>
        </div>
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <AlertTriangle className="w-4 h-4 text-orange-400" />
          <span>{task.deadlineRisk || 'Low'} Risk</span>
        </div>
      </div>

      <button 
        onClick={onStart}
        className="w-full bg-slate-900 text-white py-3 rounded-xl font-semibold flex items-center justify-center gap-2 hover:bg-slate-800 transition-colors"
      >
        <Play className="w-4 h-4" />
        Start Focus Session
      </button>
    </motion.div>
  );
}
