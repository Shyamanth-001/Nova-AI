import React from 'react';

type MotivationLevel = 'Not at all' | 'Meh' | 'Ready';

interface MotivationCheckInProps {
  isOpen: boolean;
  onClose: () => void;
  taskTitle: string;
  onMotivationSelected: (level: MotivationLevel) => void;
  isLoading?: boolean;
}

const MotivationCheckIn: React.FC<MotivationCheckInProps> = ({ isOpen, onClose, taskTitle, onMotivationSelected, isLoading = false }) => {
  if (!isOpen) return null;

  const options: { level: MotivationLevel; emoji: string; label: string }[] = [
    { level: 'Not at all', emoji: '😩', label: 'Not at all' },
    { level: 'Meh', emoji: '😐', label: 'Meh' },
    { level: 'Ready', emoji: '💪', label: 'Ready' },
  ];

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-sm shadow-xl">
        <h2 className="text-lg font-bold mb-6 text-center text-slate-900 tracking-tight">
          How ready are you for: <span className="block text-indigo-600">{taskTitle}</span>?
        </h2>
        
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-6 text-center">
            <svg className="animate-spin h-8 w-8 text-indigo-600 mb-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <p className="text-xs text-slate-500 font-medium animate-pulse">Personalizing your motivation boost...</p>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-4">
            {options.map((option) => (
              <button
                key={option.level}
                disabled={isLoading}
                onClick={() => {
                  onMotivationSelected(option.level);
                }}
                className="flex flex-col items-center gap-2 p-4 rounded-lg border border-indigo-100/50 bg-indigo-50/40 hover:bg-indigo-50/80 hover:border-indigo-200 transition-all duration-200 hover:scale-[1.05] hover:-translate-y-0.5 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm hover:shadow"
              >
                <span className="text-4xl">{option.emoji}</span>
                <span className="text-xs font-semibold text-indigo-950">{option.label}</span>
              </button>
            ))}
          </div>
        )}

        <button
          onClick={onClose}
          disabled={isLoading}
          className="w-full mt-6 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-200 transition-all duration-200 hover:scale-[1.01] hover:-translate-y-0.5 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-sm"
        >
          Cancel
        </button>
      </div>
    </div>
  );
};

export default MotivationCheckIn;
