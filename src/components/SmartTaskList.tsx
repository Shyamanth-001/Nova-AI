import React from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Target } from 'lucide-react';

export default function SmartTaskList() {
  const tasks = [
    { title: 'Fix dashboard glitch', priority: 95 },
    { title: 'Prepare board deck', priority: 80 },
  ];

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-display font-semibold text-slate-900">Priority Queue</h2>
      {tasks.map((task, i) => (
        <motion.div 
          key={i}
          whileHover={{ scale: 1.01 }}
          className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between"
        >
          <div className="flex items-center gap-4">
            <CheckCircle2 className="text-slate-200 hover:text-indigo-600 cursor-pointer" />
            <div>
              <h4 className="font-semibold text-slate-900">{task.title}</h4>
              <p className="text-xs text-slate-400">AI Priority Score: {task.priority}</p>
            </div>
          </div>
          <button className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full">
            Focus
          </button>
        </motion.div>
      ))}
    </div>
  );
}
