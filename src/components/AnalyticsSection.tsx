import React from 'react';
import { motion } from 'motion/react';
import { BarChart3, TrendingUp, Zap } from 'lucide-react';

export default function AnalyticsSection() {
  return (
    <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 space-y-6">
      <h2 className="text-xl font-display font-semibold text-slate-900">AI Productivity Insights</h2>
      
      <div className="p-4 bg-indigo-50 rounded-2xl border border-indigo-100">
        <p className="text-sm text-indigo-900 leading-relaxed">
          <strong>Trend:</strong> You work best after 6 PM. Consider scheduling deep work during this peak.
        </p>
      </div>

      <div className="space-y-4">
        <div className="flex justify-between items-center text-sm">
          <span className="text-slate-500">Focus Trend</span>
          <span className="text-indigo-600 font-semibold">+12%</span>
        </div>
        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
          <div className="h-full bg-indigo-500 w-[72%]"></div>
        </div>
      </div>
    </div>
  );
}
