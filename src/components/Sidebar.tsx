import React from 'react';
import { LayoutGrid, CheckSquare, BrainCircuit, BarChart3, Settings } from 'lucide-react';

export default function Sidebar() {
  return (
    <aside className="w-20 bg-slate-900 text-slate-400 flex flex-col items-center py-10 gap-8">
      <div className="w-10 h-10 bg-indigo-600 rounded-xl" />
      <nav className="flex flex-col gap-6">
        <LayoutGrid className="hover:text-white cursor-pointer" />
        <CheckSquare className="hover:text-white cursor-pointer" />
        <BrainCircuit className="hover:text-white cursor-pointer" />
        <BarChart3 className="hover:text-white cursor-pointer" />
      </nav>
      <div className="mt-auto">
        <Settings className="hover:text-white cursor-pointer" />
      </div>
    </aside>
  );
}
