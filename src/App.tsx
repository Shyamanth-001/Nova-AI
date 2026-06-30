/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import Markdown from 'react-markdown';
import { Trash2, Plus, CheckCircle2, Circle, ClipboardList, Calendar, Clock, AlertCircle, X, Image as ImageIcon, Mic, Flame, BellOff, Sparkles, Award, Lock, Info, Settings } from 'lucide-react';
import MotivationCheckIn from './components/MotivationCheckIn';
import Hero from './components/Hero';
import TaskCard from './components/TaskCard';
import Login from './components/Login';

interface MicroStep {
  step: string;
  minutes: number;
}

interface BusyBlock {
  start: string;
  end: string;
}

interface CalendarEvent {
  taskId: string;
  start: string;
  end: string;
}

interface RescueHistory {
  taskTitle: string;
  rescuedAt: number;
  minutesToSpare: number;
}

interface LifeSaverScore {
  current: number;
  lastWeekKey?: string;
  history: { week: string; score: number }[];
  awardedTasks?: Record<string, { rescued?: boolean; completionBonus?: boolean; motivation?: boolean }>;
}

interface FocusCheckIn {
  level: 'Low' | 'Okay' | 'High';
  timestamp: number;
}

interface UserProfile {
  rescueHistory: RescueHistory[];
  lowMotivationCountByCategory?: Record<string, number>;
  mehMotivationCountByCategory?: Record<string, number>;
  readyMotivationCountByCategory?: Record<string, number>;
  avgCompletionTimeByCategory?: Record<string, number>;
  completedCountByCategory?: Record<string, number>;
  energyByHour?: Record<string, number>;
  energyCountByHour?: Record<string, number>;
  lifeSaverScore?: LifeSaverScore;
  badges?: string[];
  focusCheckIns?: FocusCheckIn[];
}

interface MotivationLogEntry {
  level: 'Not at all' | 'Meh' | 'Ready';
  timestamp: number;
}

interface Task {
  id: string;
  title: string;
  category: string;
  deadline: string | null;
  estimatedMinutes: number | null;
  snoozeCount: number;
  status: 'pending' | 'completed' | 'rescued';
  createdAt: number;
  microSteps?: MicroStep[];
  motivationLog?: MotivationLogEntry[];
  startedAt?: number;
  completedAt?: number;
  completedAfterCompassionateMode?: boolean;
  actualMinutes?: number;
}

function getISOWeekAndYear(date: Date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${weekNo < 10 ? '0' + weekNo : weekNo}`;
}

function checkAndResetWeeklyScore(profile: UserProfile): UserProfile {
  const currentWeekKey = getISOWeekAndYear(new Date());
  
  if (!profile.lifeSaverScore) {
    profile.lifeSaverScore = {
      current: 0,
      lastWeekKey: currentWeekKey,
      history: [],
      awardedTasks: {}
    };
    return profile;
  }

  const lss = profile.lifeSaverScore;
  if (!lss.lastWeekKey) {
    lss.lastWeekKey = currentWeekKey;
  } else if (lss.lastWeekKey !== currentWeekKey) {
    if (!lss.history) {
      lss.history = [];
    }
    lss.history.push({
      week: lss.lastWeekKey,
      score: lss.current
    });
    lss.current = 0;
    lss.lastWeekKey = currentWeekKey;
  }

  return profile;
}

function checkBadges(profile: UserProfile, tasksList: Task[]): UserProfile {
  if (!profile.badges) {
    profile.badges = [];
  }

  const currentBadges = new Set(profile.badges);
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

  // 1. last_minute_legend: rescueHistory.length is 5 or more within the last 7 days
  const recentRescues = (profile.rescueHistory || []).filter(h => h.rescuedAt >= sevenDaysAgo);
  if (recentRescues.length >= 5) {
    currentBadges.add('last_minute_legend');
  }

  // 2. procrastination_slayer: if any completed task had less than 2 hours remaining before its deadline when marked done
  const hasProcrastinationSlayer = tasksList.some(task => {
    if (task.status === 'completed' && task.deadline) {
      const deadlineTime = new Date(task.deadline).getTime();
      const completionTime = task.completedAt || Date.now();
      const timeLeft = deadlineTime - completionTime;
      return timeLeft > 0 && timeLeft < 2 * 60 * 60 * 1000;
    }
    return false;
  });
  if (hasProcrastinationSlayer) {
    currentBadges.add('procrastination_slayer');
  }

  // 3. phoenix_mode: user entered Rescue Mode 3+ times total, and all of those tasks ended up with status 'rescued' (not abandoned)
  const totalRescues = profile.rescueHistory || [];
  const enteredRescue3Times = totalRescues.length >= 3;
  const hasAbandoned = tasksList.some(t => {
    const isRescuedTask = totalRescues.some(h => h.taskTitle === t.title);
    return isRescuedTask && t.status === 'pending';
  });
  if (enteredRescue3Times && !hasAbandoned) {
    currentBadges.add('phoenix_mode');
  }

  // 4. sniper_focus: any task's actualMinutes was less than its estimatedMinutes
  const hasSniperFocus = tasksList.some(task => {
    return task.status === 'completed' && 
           task.actualMinutes !== undefined && 
           task.estimatedMinutes !== null && 
           task.actualMinutes < task.estimatedMinutes;
  });
  if (hasSniperFocus) {
    currentBadges.add('sniper_focus');
  }

  // 5. snooze_button_champion: any task has snoozeCount of 3 or more and is completed
  const hasSnoozeChampion = tasksList.some(task => {
    return task.status === 'completed' && task.snoozeCount >= 3;
  });
  if (hasSnoozeChampion) {
    currentBadges.add('snooze_button_champion');
  }

  // 6. 3am_warrior: any task was completed between midnight and 4am based on completion timestamp
  const has3amWarrior = tasksList.some(task => {
    if (task.status === 'completed' && task.completedAt) {
      const date = new Date(task.completedAt);
      const hour = date.getHours();
      return hour >= 0 && hour < 4;
    }
    return false;
  });
  if (has3amWarrior) {
    currentBadges.add('3am_warrior');
  }

  // 7. comeback_kid: placeholder condition for task completed after Compassionate Mode was triggered (Phase 7)
  const hasComebackKid = tasksList.some(task => {
    return task.status === 'completed' && task.completedAfterCompassionateMode === true;
  });
  if (hasComebackKid) {
    currentBadges.add('comeback_kid');
  }

  profile.badges = Array.from(currentBadges);
  return profile;
}

const BADGES_INFO = [
  {
    id: 'last_minute_legend',
    name: 'Last Minute Legend',
    desc: 'Rescued 5+ tasks in a week. Adrenaline is your favorite morning coffee.',
    emoji: '🚨'
  },
  {
    id: 'procrastination_slayer',
    name: 'Procrastination Slayer',
    desc: 'Completed with <2 hours left. Living life dangerously close to the edge.',
    emoji: '⚔️'
  },
  {
    id: 'phoenix_mode',
    name: 'Phoenix Mode',
    desc: 'Entered Rescue Mode 3+ times, saved all. Out of the ashes of your schedule, a champion rises.',
    emoji: '🔥'
  },
  {
    id: 'sniper_focus',
    name: 'Sniper Focus',
    desc: 'Finished faster than estimated. Target acquired, target destroyed.',
    emoji: '🎯'
  },
  {
    id: 'snooze_button_champion',
    name: 'Snooze Button Champion',
    desc: 'Completed after 3+ snoozes. You slept, you conquered, you delivered!',
    emoji: '⏰'
  },
  {
    id: '3am_warrior',
    name: '3AM Warrior',
    desc: 'Finished between midnight and 4 AM. Sleep is for the weak, code is for the night.',
    emoji: '🦉'
  },
  {
    id: 'comeback_kid',
    name: 'Comeback Kid',
    desc: 'Completed a task after Compassionate Mode was triggered. Down but never out!',
    emoji: '🌟'
  }
];

function seedDemoData() {
  if (typeof window === 'undefined') return;
  const isEmpty = localStorage.length === 0 || (!localStorage.getItem('vibe2ship_tasks') && !localStorage.getItem('vibe2ship_profile'));
  if (!isEmpty) return;

  const demoProfile: UserProfile = {
    rescueHistory: [
      {
        taskTitle: "Refactor database query engine",
        rescuedAt: Date.now() - 3 * 24 * 60 * 60 * 1000,
        minutesToSpare: 45
      },
      {
        taskTitle: "Analyze user churn feedback",
        rescuedAt: Date.now() - 6 * 24 * 60 * 60 * 1000,
        minutesToSpare: 20
      },
      {
        taskTitle: "Draft Q3 engineering roadmap",
        rescuedAt: Date.now() - 9 * 24 * 60 * 60 * 1000,
        minutesToSpare: 75
      },
      {
        taskTitle: "Prepare board slide deck",
        rescuedAt: Date.now() - 12 * 24 * 60 * 60 * 1000,
        minutesToSpare: 35
      }
    ],
    avgCompletionTimeByCategory: {
      writing: 45,
      coding: 90,
      research: 60,
      meeting: 20
    },
    completedCountByCategory: {
      writing: 3,
      coding: 2,
      research: 2,
      meeting: 2
    },
    energyByHour: {
      "9": 0.4,
      "10": 0.5,
      "11": 0.8,
      "12": 1.1,
      "14": 1.2,
      "16": 1.5
    },
    energyCountByHour: {
      "9": 3,
      "10": 2,
      "11": 1,
      "12": 1,
      "14": 1,
      "16": 1
    },
    lifeSaverScore: {
      current: 45,
      lastWeekKey: getISOWeekAndYear(new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)),
      history: [
        { week: "2026-W25", score: 65 }
      ],
      awardedTasks: {}
    },
    badges: ['sniper_focus', 'snooze_button_champion']
  };

  const now = Date.now();
  const demoTasks: Task[] = [
    {
      id: "demo-task-1",
      title: "Write technical design document for API v2",
      category: "writing",
      deadline: new Date(now + 24 * 60 * 60 * 1000).toISOString(),
      estimatedMinutes: 60,
      snoozeCount: 0,
      status: "pending",
      createdAt: now - 2 * 60 * 60 * 1000
    },
    {
      id: "demo-task-2",
      title: "Fix state synchronization glitch in dashboard",
      category: "coding",
      deadline: new Date(now + 2 * 24 * 60 * 60 * 1000).toISOString(),
      estimatedMinutes: 45,
      snoozeCount: 1,
      status: "pending",
      createdAt: now - 4 * 60 * 60 * 1000
    },
    {
      id: "demo-task-3",
      title: "Perform literature review on task scheduling heuristics",
      category: "research",
      deadline: null,
      estimatedMinutes: 90,
      snoozeCount: 0,
      status: "pending",
      createdAt: now - 1 * 24 * 60 * 60 * 1000
    },
    {
      id: "demo-task-4",
      title: "Weekly project alignment with product team",
      category: "meeting",
      deadline: new Date(now + 3 * 24 * 60 * 60 * 1000).toISOString(),
      estimatedMinutes: 30,
      snoozeCount: 0,
      status: "pending",
      createdAt: now - 3 * 60 * 60 * 1000
    }
  ];

  localStorage.setItem('vibe2ship_profile', JSON.stringify(demoProfile));
  localStorage.setItem('vibe2ship_tasks', JSON.stringify(demoTasks));
}

seedDemoData();

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('vibe2ship_auth') === 'true';
    }
    return false;
  });

  const handleLogin = () => {
    setIsAuthenticated(true);
    localStorage.setItem('vibe2ship_auth', 'true');
  };

  const [tasks, setTasks] = useState<Task[]>(() => {
    try {
      const saved = localStorage.getItem('vibe2ship_tasks');
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return parsed.map((item: any) => ({
          id: item.id || ((typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : Math.random().toString(36).substring(2, 11)),
          title: item.title || item.text || 'Untitled Task',
          category: item.category || 'other',
          deadline: item.deadline !== undefined ? item.deadline : null,
          estimatedMinutes: typeof item.estimatedMinutes === 'number' ? item.estimatedMinutes : null,
          snoozeCount: typeof item.snoozeCount === 'number' ? item.snoozeCount : 0,
          status: item.status || (item.completed ? 'completed' : 'pending'),
          createdAt: item.createdAt || Date.now(),
        }));
      }
      return [];
    } catch {
      return [];
    }
  });
  const [inputText, setInputText] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showInfoModal, setShowInfoModal] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('vibe2ship_has_seen_info') !== 'true';
    }
    return false;
  });
  const handleCloseInfoModal = () => {
    setShowInfoModal(false);
    localStorage.setItem('vibe2ship_has_seen_info', 'true');
  };
  const [isRescueModalOpen, setIsRescueModalOpen] = useState(false);
  
  // Mock Calendar State
  const [freeBusyBlocks, setFreeBusyBlocks] = useState<BusyBlock[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);

  const handleConnectCalendarDemo = () => {
    setFreeBusyBlocks([
      { start: '10:00', end: '11:00' },
      { start: '14:00', end: '15:00' }
    ]);
  };

  const handleBlockTime = (taskId: string) => {
    // Mock: just add a hardcoded event
    setCalendarEvents([...calendarEvents, { taskId, start: '11:00', end: '12:00' }]);
  };
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [simulationHours, setSimulationHours] = useState(2);

  const handleResetDemoData = () => {
    localStorage.clear();
    sessionStorage.clear();
    window.location.reload();
  };

  const handleSimulateTime = () => {
    setTasks(prev => prev.map(task => {
      if (task.deadline) {
        const d = new Date(task.deadline);
        if (!isNaN(d.getTime())) {
          return {
            ...task,
            deadline: new Date(d.getTime() - (simulationHours * 60 * 60 * 1000)).toISOString()
          };
        }
      }
      return task;
    }));
    setShowSettingsModal(false);
    setToast({ message: `Simulated time passing by ${simulationHours} hours`, type: 'info', level: 1 });
    setTimeout(() => setToast(null), 3000);
  };

  const [focusedRescueTask, setFocusedRescueTask] = useState<Task | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile>(() => {
    const saved = localStorage.getItem('vibe2ship_profile');
    return saved ? JSON.parse(saved) : { rescueHistory: [] };
  });
  const [showFocusPrompt, setShowFocusPrompt] = useState(() => {
    if (typeof window !== 'undefined') {
      return sessionStorage.getItem('vibe2ship_session_prompt_shown') !== 'true';
    }
    return false;
  });

  const handleFocusCheckIn = (level: 'Low' | 'Okay' | 'High') => {
    setUserProfile((prevProfile) => {
      const focusCheckIns = [...(prevProfile.focusCheckIns || [])];
      focusCheckIns.push({
        level,
        timestamp: Date.now()
      });
      const updated = {
        ...prevProfile,
        focusCheckIns
      };
      localStorage.setItem('vibe2ship_profile', JSON.stringify(updated));
      return updated;
    });

    if (typeof window !== 'undefined') {
      sessionStorage.setItem('vibe2ship_session_prompt_shown', 'true');
    }
    setShowFocusPrompt(false);
  };
  const [newlyUnlocked, setNewlyUnlocked] = useState<string[]>([]);
  const prevBadgesRef = useRef<string[]>([]);
  const [compassionateMode, setCompassionateMode] = useState(false);
  const [compassionateMessage, setCompassionateMessage] = useState('');
  const [loadingCompassionateMessage, setLoadingCompassionateMessage] = useState(false);

  const shouldEnterCompassionateMode = () => {
    const countOverdue = tasks.filter(task => {
      if (task.status === 'completed' || task.status === 'done') return false;
      if (!task.deadline) return false;
      return new Date(task.deadline).getTime() < Date.now();
    }).length;

    const focusCheckIns = userProfile.focusCheckIns || [];
    const lastThreeLow = focusCheckIns.length >= 3 && 
      focusCheckIns.slice(-3).every(ci => ci.level === 'Low');

    return countOverdue >= 2 || lastThreeLow;
  };

  useEffect(() => {
    const countOverdue = tasks.filter(task => {
      if (task.status === 'completed' || task.status === 'done') return false;
      if (!task.deadline) return false;
      return new Date(task.deadline).getTime() < Date.now();
    }).length;

    const focusCheckIns = userProfile.focusCheckIns || [];
    const lastThreeLow = focusCheckIns.length >= 3 && 
      focusCheckIns.slice(-3).every(ci => ci.level === 'Low');

    const lastCheckIn = focusCheckIns.length > 0 ? focusCheckIns[focusCheckIns.length - 1] : null;
    const lastCheckInNotLow = !lastCheckIn || lastCheckIn.level !== 'Low';

    if (compassionateMode) {
      if (countOverdue < 2 && lastCheckInNotLow) {
        setCompassionateMode(false);
        setToast({
          id: Math.random().toString(36).substring(2, 11),
          message: "Nice, you're back on track!",
          taskId: '',
          level: 1
        });
        setTimeout(() => {
          setToast(null);
        }, 5000);
      }
    } else {
      const isCompassionate = countOverdue >= 2 || lastThreeLow;
      if (isCompassionate) {
        setCompassionateMode(true);
      }
    }
  }, [tasks, userProfile.focusCheckIns, compassionateMode]);

  const lastRescueKey = userProfile.rescueHistory && userProfile.rescueHistory.length > 0
    ? `${userProfile.rescueHistory.length}-${userProfile.rescueHistory[userProfile.rescueHistory.length - 1].taskTitle}-${userProfile.rescueHistory[userProfile.rescueHistory.length - 1].minutesToSpare}`
    : 'empty';

  useEffect(() => {
    let active = true;
    if (compassionateMode) {
      const mostRecent = userProfile.rescueHistory && userProfile.rescueHistory.length > 0 
        ? userProfile.rescueHistory[userProfile.rescueHistory.length - 1] 
        : null;

      const fetchMsg = async () => {
        setLoadingCompassionateMessage(true);
        try {
          const res = await fetch('/api/get-compassionate-message', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ mostRecentRescueHistoryEntry: mostRecent }),
          });
          const data = await res.json();
          if (active && data.message) {
            setCompassionateMessage(data.message);
          }
        } catch (err) {
          console.error("Error fetching compassionate message:", err);
          if (active) {
            setCompassionateMessage("We had a tiny glitch fetching your gentle reminder, but we wanted to say: We know things are a bit overwhelming right now, but you're doing great. Take a deep breath and let's tackle your top task together whenever you're ready.");
          }
        } finally {
          if (active) {
            setLoadingCompassionateMessage(false);
          }
        }
      };
      
      fetchMsg();
    } else {
      setCompassionateMessage('');
    }
    return () => {
      active = false;
    };
  }, [compassionateMode, lastRescueKey]);

  useEffect(() => {
    if (userProfile?.badges) {
      const currentBadges = userProfile.badges;
      const prevBadges = prevBadgesRef.current;
      // Only find newly unlocked if there was already some tracking (to avoid triggering all saved on initial load)
      if (prevBadges.length > 0) {
        const newly = currentBadges.filter(b => !prevBadges.includes(b));
        if (newly.length > 0) {
          setNewlyUnlocked(prev => [...prev, ...newly]);
          setTimeout(() => {
            setNewlyUnlocked(prev => prev.filter(b => !newly.includes(b)));
          }, 5000);
        }
      }
      prevBadgesRef.current = currentBadges;
    }
  }, [userProfile?.badges]);
  const [toast, setToast] = useState<{ id: string; message: string; taskId: string; level: number } | null>(null);
  const [pendingToast, setPendingToast] = useState<{ id: string; message: string; taskId: string; level: number } | null>(null);
  const [checkInTask, setCheckInTask] = useState<Task | null>(null);
  const [rescueToastCount, setRescueToastCount] = useState<Record<string, number>>({});
  const [topTaskExplanations, setTopTaskExplanations] = useState<Record<string, string>>({});
  const [loadingExplanations, setLoadingExplanations] = useState<Record<string, boolean>>({});
  const [motivationSuggestions, setMotivationSuggestions] = useState<Record<string, string>>({});
  const [isFetchingMotivation, setIsFetchingMotivation] = useState(false);
  const [taskHelpResults, setTaskHelpResults] = useState<Record<string, string>>({});
  const [taskHelpLoading, setTaskHelpLoading] = useState<Record<string, boolean>>({});
  const [taskHelpExpanded, setTaskHelpExpanded] = useState<Record<string, boolean>>({});
  const [microStepErrors, setMicroStepErrors] = useState<Record<string, string>>({});
  const [lastCheckInTimes, setLastCheckInTimes] = useState<Record<string, number>>({});
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const calculatePriorityScore = (task: Task) => {
    let urgencyScore = 20; // Default low score for no deadline
    if (task.deadline) {
      const deadlineDate = new Date(task.deadline);
      const now = new Date();
      const diffMs = deadlineDate.getTime() - now.getTime();
      const hoursRemaining = Math.max(0, diffMs / (1000 * 60 * 60));
      urgencyScore = Math.max(0, 100 - hoursRemaining);
    }
    const snoozePenalty = 15 * (task.snoozeCount || 0);
    const effortBonus = (task.estimatedMinutes !== null && task.estimatedMinutes <= 30) ? 10 : 0;
    return urgencyScore + snoozePenalty + effortBonus;
  };

  const isRescueMode = (task: Task) => {
    if (task.status === 'completed' || !task.deadline) return false;
    const deadlineDate = new Date(task.deadline);
    const now = new Date();
    const diffMs = deadlineDate.getTime() - now.getTime();
    const hoursRemaining = diffMs / (1000 * 60 * 60);
    return hoursRemaining < 24;
  };

  const lastFocusCheckIn = userProfile.focusCheckIns && userProfile.focusCheckIns.length > 0 
    ? userProfile.focusCheckIns[userProfile.focusCheckIns.length - 1] 
    : null;

  const sortedTasks = [...tasks].sort((a, b) => calculatePriorityScore(b) - calculatePriorityScore(a));
  
  let displayedTasks = sortedTasks;
  if (compassionateMode) {
    const incompleteTasks = [...tasks].filter(t => t.status !== 'completed');
    if (incompleteTasks.length > 0) {
      incompleteTasks.sort((a, b) => {
        const minA = a.estimatedMinutes !== null ? a.estimatedMinutes : Infinity;
        const minB = b.estimatedMinutes !== null ? b.estimatedMinutes : Infinity;
        if (minA !== minB) {
          return minA - minB;
        }
        return a.id.localeCompare(b.id);
      });
      displayedTasks = [incompleteTasks[0]];
    } else {
      displayedTasks = [];
    }
  }
  
  let eligibleTasks = sortedTasks;
  if (lastFocusCheckIn?.level === 'Low') {
    const lowEnergyTasks = sortedTasks.filter(task => task.estimatedMinutes !== null && task.estimatedMinutes <= 20);
    if (lowEnergyTasks.length > 0) {
      eligibleTasks = lowEnergyTasks;
    }
  }

  const topTask = eligibleTasks.length > 0 ? eligibleTasks[0] : null;
  const focusKey = lastFocusCheckIn?.level || 'default';
  const explanationCacheKey = topTask ? `${topTask.id}-${focusKey}` : '';

  useEffect(() => {
    if (topTask && !topTaskExplanations[explanationCacheKey]) {
      const fetchReason = async () => {
        setLoadingExplanations(prev => ({ ...prev, [explanationCacheKey]: true }));
        try {
          let hoursRemaining = 0;
          if (topTask.deadline) {
            const deadlineDate = new Date(topTask.deadline);
            const now = new Date();
            const diffMs = deadlineDate.getTime() - now.getTime();
            hoursRemaining = Math.max(0, diffMs / (1000 * 60 * 60));
          }
          const response = await fetch('/api/get-priority-reason', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              title: topTask.title,
              hoursRemaining: hoursRemaining.toFixed(1),
              snoozeCount: topTask.snoozeCount || 0,
              estimatedMinutes: topTask.estimatedMinutes || 0,
              focusLevel: lastFocusCheckIn?.level || null,
            }),
          });
          const data = await response.json();
          setTopTaskExplanations(prev => ({
            ...prev,
            [explanationCacheKey]: data.reason || "This task is critical to keep your project moving efficiently."
          }));
        } catch (error) {
          console.error("Failed to fetch priority reason:", error);
          setTopTaskExplanations(prev => ({
            ...prev,
            [explanationCacheKey]: "We had a tiny issue connecting to the priority assistant, but we highly recommend tackling this task next to maintain your excellent progress!"
          }));
        } finally {
          setLoadingExplanations(prev => ({ ...prev, [explanationCacheKey]: false }));
        }
      };
      fetchReason();
    }
  }, [topTask?.id, explanationCacheKey, lastFocusCheckIn?.level]);

  useEffect(() => {
    // In production, this interval would be 15-30 minutes. 30s is for testing.
    const interval = setInterval(() => {
      const rescueTasks = tasks.filter(task => isRescueMode(task) && task.status === 'pending');
      if (rescueTasks.length === 0 || isRescueModalOpen || focusedRescueTask) return;

      const task = rescueTasks[0]; // Just take the first for now
      const count = rescueToastCount[task.id] || 0;
      if (count < 3) {
        const messages = [
          'Hey, this is due soon!',
          'This really needs your attention now',
          'This is urgent - let\'s tackle it together'
        ];
        const toastData = { id: task.id, message: messages[count], taskId: task.id, level: count + 1 };
        
        const now = Date.now();
        const lastShown = lastCheckInTimes[task.id] || 0;

        if (now - lastShown >= 10 * 60 * 1000) {
          setPendingToast(toastData);
          setCheckInTask(task);
          setRescueToastCount(prev => ({ ...prev, [task.id]: count + 1 }));
          setLastCheckInTimes(prev => ({ ...prev, [task.id]: now }));
        } else {
          // If already checked in within the last 10 minutes, bypass the check-in modal
          // and show the nudge as a standard toast directly.
          setToast(toastData);
          setRescueToastCount(prev => ({ ...prev, [task.id]: count + 1 }));
          // Auto-hide toast after 5s
          setTimeout(() => setToast(null), 5000);
        }
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [tasks, rescueToastCount, focusedRescueTask, isRescueModalOpen, lastCheckInTimes]);

  useEffect(() => {
    tasks.forEach(task => {
        if (isRescueMode(task) && !task.microSteps) {
            const fetchMicroSteps = async () => {
                try {
                    const response = await fetch('/api/breakdown-task', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            title: task.title,
                            category: task.category,
                            estimatedMinutes: task.estimatedMinutes
                        }),
                    });
                    const data = await response.json();
                    setTasks(prev => prev.map(t => t.id === task.id ? { ...t, microSteps: data.microSteps } : t));
                } catch (error) {
                    console.error("Failed to fetch micro-steps:", error);
                    setMicroStepErrors(prev => ({
                        ...prev,
                        [task.id]: "We couldn't load custom steps right now. Try breaking the task into small 5-minute actions!"
                    }));
                }
            };
            fetchMicroSteps();
        }
    });
  }, [tasks]);

  useEffect(() => {
    setUserProfile((prev) => {
      const updated = checkAndResetWeeklyScore({ ...prev });
      localStorage.setItem('vibe2ship_profile', JSON.stringify(updated));
      return updated;
    });
  }, []);

  const updateLifeSaverScore = (task: Task, newStatus: 'pending' | 'completed' | 'rescued') => {
    setUserProfile((prevProfile) => {
      let updated = { ...prevProfile };
      updated = checkAndResetWeeklyScore(updated);
      
      const lss = updated.lifeSaverScore!;
      if (!lss.awardedTasks) {
        lss.awardedTasks = {};
      }
      if (!lss.awardedTasks[task.id]) {
        lss.awardedTasks[task.id] = {};
      }
      const taskAwards = lss.awardedTasks[task.id];

      let addedPoints = 0;

      if (newStatus === 'rescued') {
        if (!taskAwards.rescued) {
          addedPoints += 25;
          taskAwards.rescued = true;
        }
      } else if (newStatus === 'completed') {
        if (task.deadline) {
          const deadlineTime = new Date(task.deadline).getTime();
          const timeLeft = deadlineTime - Date.now();
          if (timeLeft > 24 * 60 * 60 * 1000) {
            if (!taskAwards.completionBonus) {
              addedPoints += 10;
              taskAwards.completionBonus = true;
            }
          }
        }
      }

      const hasMotivationCheckIn = !!(task.motivationLog && task.motivationLog.length > 0);
      if (hasMotivationCheckIn) {
        if (!taskAwards.motivation) {
          addedPoints += 5;
          taskAwards.motivation = true;
        }
      }

      if (addedPoints > 0) {
        lss.current += addedPoints;
      }

      // Construct the updated task to run checkBadges on
      const updatedTask = {
        ...task,
        status: newStatus,
        completedAt: newStatus === 'completed' ? (task.completedAt || Date.now()) : (newStatus === 'pending' ? undefined : task.completedAt),
      };
      if (newStatus === 'completed' && !updatedTask.actualMinutes) {
        const startTime = task.startedAt || task.createdAt;
        updatedTask.actualMinutes = Math.max(0.1, (Date.now() - startTime) / (1000 * 60));
      }

      const updatedTasksList = tasks.map(t => t.id === task.id ? updatedTask : t);
      updated = checkBadges(updated, updatedTasksList);

      localStorage.setItem('vibe2ship_profile', JSON.stringify(updated));
      return updated;
    });
  };

  const handleMotivationSelected = async (level: 'Not at all' | 'Meh' | 'Ready') => {
    if (checkInTask && pendingToast) {
      setIsFetchingMotivation(true);
      const updatedLog = [...(checkInTask.motivationLog || []), { level, timestamp: Date.now() }];
      const updatedTask = { ...checkInTask, motivationLog: updatedLog };

      setTasks(prev => prev.map(t => t.id === checkInTask.id ? updatedTask : t));
      
      const category = checkInTask.category || 'other';
      const updatedProfile = { ...userProfile };

      if (level === 'Not at all') {
        const counts = { ...(updatedProfile.lowMotivationCountByCategory || {}) };
        counts[category] = (counts[category] || 0) + 1;
        updatedProfile.lowMotivationCountByCategory = counts;
      } else if (level === 'Meh') {
        const counts = { ...(updatedProfile.mehMotivationCountByCategory || {}) };
        counts[category] = (counts[category] || 0) + 1;
        updatedProfile.mehMotivationCountByCategory = counts;
      } else if (level === 'Ready') {
        const counts = { ...(updatedProfile.readyMotivationCountByCategory || {}) };
        counts[category] = (counts[category] || 0) + 1;
        updatedProfile.readyMotivationCountByCategory = counts;
      }

      setUserProfile(updatedProfile);
      localStorage.setItem('vibe2ship_profile', JSON.stringify(updatedProfile));

      updateLifeSaverScore(updatedTask, checkInTask.status);

      try {
        const mostRecentEntry = userProfile.rescueHistory.length > 0 ? userProfile.rescueHistory[userProfile.rescueHistory.length - 1].taskTitle : null;
        const response = await fetch('/api/get-motivation-suggestion', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            level, 
            title: checkInTask.title,
            mostRecentRescueHistoryEntry: mostRecentEntry
          }),
        });
        const data = await response.json();
        setMotivationSuggestions(prev => ({ ...prev, [checkInTask.id]: data.suggestion }));
      } catch (error) {
        console.error("Failed to fetch motivation suggestion:", error);
        setMotivationSuggestions(prev => ({ 
          ...prev, 
          [checkInTask.id]: "We had a brief hiccup loading your custom boost, but remember: even the smallest forward step builds momentum! Try spending just 2 minutes on the task to start." 
        }));
      } finally {
        setIsFetchingMotivation(false);
        setToast(pendingToast);
        setTimeout(() => setToast(null), 5000);
        setCheckInTask(null);
        setPendingToast(null);
      }
    }
  };

  const updateProfileWithCompletionStats = (task: Task, extraFields?: Partial<UserProfile>) => {
    const category = task.category || 'other';
    const startTime = task.startedAt || task.createdAt;
    const actualMinutes = Math.max(0.1, (Date.now() - startTime) / (1000 * 60));
    const estMin = task.estimatedMinutes && task.estimatedMinutes > 0 ? task.estimatedMinutes : 30;
    const relativeSpeed = actualMinutes / estMin;
    const hour = new Date().getHours();

    setUserProfile((prevProfile) => {
      const completedCountByCategory = { ...(prevProfile.completedCountByCategory || {}) };
      const avgCompletionTimeByCategory = { ...(prevProfile.avgCompletionTimeByCategory || {}) };

      const prevCount = completedCountByCategory[category] || 0;
      const oldAverage = avgCompletionTimeByCategory[category];

      const newCategoryCount = prevCount + 1;
      let newCategoryAverage = actualMinutes;
      if (oldAverage !== undefined && oldAverage !== null) {
        newCategoryAverage = (oldAverage * prevCount + actualMinutes) / newCategoryCount;
      }

      completedCountByCategory[category] = newCategoryCount;
      avgCompletionTimeByCategory[category] = newCategoryAverage;

      const energyByHour = { ...(prevProfile.energyByHour || {}) };
      const energyCountByHour = { ...(prevProfile.energyCountByHour || {}) };

      const prevHourCount = energyCountByHour[hour] || 0;
      const oldHourAverage = energyByHour[hour];

      const newHourCount = prevHourCount + 1;
      let newHourAverage = relativeSpeed;
      if (oldHourAverage !== undefined && oldHourAverage !== null) {
        newHourAverage = (oldHourAverage * prevHourCount + relativeSpeed) / newHourCount;
      }

      energyCountByHour[hour] = newHourCount;
      energyByHour[hour] = newHourAverage;

      const updatedProfile = {
        ...prevProfile,
        ...extraFields,
        avgCompletionTimeByCategory,
        completedCountByCategory,
        energyByHour,
        energyCountByHour,
      };

      if (extraFields?.rescueHistory) {
        updatedProfile.rescueHistory = extraFields.rescueHistory;
      }

      localStorage.setItem('vibe2ship_profile', JSON.stringify(updatedProfile));
      return updatedProfile;
    });
  };

  const getInsights = () => {
    const completedCountByCategory = userProfile.completedCountByCategory || {};
    const energyByHour = userProfile.energyByHour || {};

    const totalCompletions = Object.values(completedCountByCategory).reduce((sum, count) => (sum as number) + (count as number), 0) as number;

    if (totalCompletions < 3) {
      return "Complete a few tasks and I'll start learning your patterns!";
    }

    // Find the category with the most completions
    let mostCompletedCategory = '';
    let maxCompletions = -1;
    for (const [category, count] of Object.entries(completedCountByCategory)) {
      const numCount = count as number;
      if (numCount > maxCompletions) {
        maxCompletions = numCount;
        mostCompletedCategory = category;
      }
    }

    // Find the hour in energyByHour with the lowest ratio
    let fastestHour = -1;
    let lowestRatio = Infinity;
    for (const [hourStr, ratio] of Object.entries(energyByHour)) {
      const hour = parseInt(hourStr, 10);
      const numRatio = ratio as number;
      if (numRatio < lowestRatio) {
        lowestRatio = numRatio;
        fastestHour = hour;
      }
    }

    if (mostCompletedCategory && fastestHour !== -1) {
      const formattedCategory = mostCompletedCategory.toLowerCase();
      const formattedHour = fastestHour < 10 ? `0${fastestHour}` : `${fastestHour}`;
      return `You finish ${formattedCategory} tasks fastest around ${formattedHour}:00. Keep up the amazing momentum!`;
    }

    return "Complete a few tasks and I'll start learning your patterns!";
  };

  const handleRescueTask = (task: Task) => {
    const rescuedAt = Date.now();
    const deadline = task.deadline ? new Date(task.deadline).getTime() : rescuedAt;
    const minutesToSpare = Math.max(0, Math.floor((deadline - rescuedAt) / (1000 * 60)));
    
    const nextRescueHistory = [
      ...userProfile.rescueHistory,
      { taskTitle: task.title, rescuedAt, minutesToSpare }
    ];

    updateProfileWithCompletionStats(task, { rescueHistory: nextRescueHistory });
    updateLifeSaverScore(task, 'rescued');

    setTasks(prev => prev.map(t => t.id === task.id ? { ...t, status: 'rescued' } : t));
    setIsRescueModalOpen(false);
  };

  const handleGetTaskHelp = async (task: Task) => {
    if (taskHelpLoading[task.id]) return;

    // If it's already expanded, toggle collapse
    if (taskHelpExpanded[task.id]) {
      setTaskHelpExpanded(prev => ({ ...prev, [task.id]: false }));
      return;
    }

    // Set expanded to true
    setTaskHelpExpanded(prev => ({ ...prev, [task.id]: true }));

    // If we already have the help text, don't fetch again unless desired
    if (taskHelpResults[task.id]) {
      return;
    }

    setTaskHelpLoading(prev => ({ ...prev, [task.id]: true }));
    try {
      const response = await fetch('/api/get-task-help', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: task.title,
          category: task.category,
        }),
      });
      const data = await response.json();
      setTaskHelpResults(prev => ({ ...prev, [task.id]: data.helpText || "Let's start with a single step!" }));
    } catch (error) {
      console.error("Error getting task help:", error);
      setTaskHelpResults(prev => ({ 
        ...prev, 
        [task.id]: "We ran into a small issue loading custom guide suggestions, but you can definitely conquer this! Try breaking the task into the smallest possible starting action, closing all other tabs, and setting a timer for just 5 minutes." 
      }));
    } finally {
      setTaskHelpLoading(prev => ({ ...prev, [task.id]: false }));
    }
  };

  const startVoiceRecording = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setErrorMsg("Voice recognition is not supported in this browser.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    
    recognition.onstart = () => {
      setIsRecording(true);
      setErrorMsg(null);
    };

    recognition.onend = () => {
      setIsRecording(false);
    };

    recognition.onresult = async (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInputText(transcript);
      // Automatically submit after a short delay so user sees what was transcribed
      setTimeout(() => handleAddTaskText(transcript), 500);
    };

    recognition.onerror = (event: any) => {
      console.error("Speech recognition error", event.error);
      setErrorMsg("Voice recognition failed: " + event.error);
      setIsRecording(false);
    };

    recognition.start();
  };

  useEffect(() => {
    localStorage.setItem('vibe2ship_tasks', JSON.stringify(tasks));
  }, [tasks]);

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsExtracting(true);
    setErrorMsg(null);

    try {
      const base64Image = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const response = await fetch('/api/extract-tasks-from-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          base64Image,
          mimeType: file.type,
          clientTime: new Date().toISOString(),
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Server returned error status: ${response.status}`);
      }

      const data = await response.json().catch(async (e) => {
        console.error("Raw response (JSON parse failed):", await response.text());
        throw new Error("Couldn't quite understand that, please try rephrasing");
      });
      if (!data.tasks || !Array.isArray(data.tasks)) {
        console.error("Raw response (Invalid structure):", data);
        throw new Error("Couldn't quite understand that, please try rephrasing");
      }

      if (data.tasks.length === 0) {
        setErrorMsg("No tasks could be identified in the image.");
      } else {
        const newTasks: Task[] = data.tasks.map((t: any) => ({
          id: (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : Math.random().toString(36).substring(2, 11),
          title: t.title || "Untitled Task",
          category: t.category || "other",
          deadline: (t.deadline && new Date(t.deadline).getTime() > Date.now()) ? t.deadline : null,
          estimatedMinutes: typeof t.estimatedMinutes === 'number' ? t.estimatedMinutes : null,
          status: 'pending',
          createdAt: Date.now(),
        }));

        setTasks((prev) => [...newTasks, ...prev]);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    } catch (error: any) {
      console.error('Error extracting tasks from image:', error);
      setErrorMsg('Something went wrong processing your image. Please make sure the image is clear and contains readable text, or feel free to describe your tasks in the text box below!');
    } finally {
      setIsExtracting(false);
    }
  };


  const handleAddTaskText = async (text: string) => {
    setIsExtracting(true);
    setErrorMsg(null);

    try {
      const response = await fetch('/api/extract-tasks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text,
          clientTime: new Date().toISOString(),
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Server returned error status: ${response.status}`);
      }

      const data = await response.json().catch(async (e) => {
        console.error("Raw response (JSON parse failed):", await response.text());
        throw new Error("Couldn't quite understand that, please try rephrasing");
      });
      if (!data.tasks || !Array.isArray(data.tasks)) {
        console.error("Raw response (Invalid structure):", data);
        throw new Error("Couldn't quite understand that, please try rephrasing");
      }

      if (data.tasks.length === 0) {
        setErrorMsg("No tasks could be identified in the text. Please specify actions clearly.");
      } else {
        const newTasks: Task[] = data.tasks.map((t: any) => ({
          id: (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : Math.random().toString(36).substring(2, 11),
          title: t.title || "Untitled Task",
          category: t.category || "other",
          deadline: (t.deadline && new Date(t.deadline).getTime() > Date.now()) ? t.deadline : null,
          estimatedMinutes: typeof t.estimatedMinutes === 'number' ? t.estimatedMinutes : null,
          snoozeCount: 0,
          status: 'pending',
          createdAt: Date.now(),
        }));

        setTasks((prev) => [...newTasks, ...prev]);
        setInputText('');
      }
    } catch (error: any) {
      console.error('Error extracting tasks:', error);
      setErrorMsg('Something went wrong extracting your tasks. Please try rephrasing or specify your actions clearly, and let\'s try again!');
    } finally {
      setIsExtracting(false);
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    handleAddTaskText(inputText.trim());
  };

  const handleDeleteTask = (id: string) => {
    setTasks((prev) => prev.filter((task) => task.id !== id));
  };

  const handleSnoozeTask = (id: string) => {
    setTasks((prev) =>
      prev.map((task) =>
        task.id === id ? { ...task, snoozeCount: (task.snoozeCount || 0) + 1 } : task
      )
    );
  };

  const handleToggleTask = (id: string) => {
    const task = tasks.find((t) => t.id === id);
    if (task) {
      const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
      let compAt: number | undefined = undefined;
      let actMin: number | undefined = undefined;

      if (nextStatus === 'completed') {
        compAt = Date.now();
        const startTime = task.startedAt || task.createdAt;
        actMin = Math.max(0.1, (Date.now() - startTime) / (1000 * 60));
        updateProfileWithCompletionStats(task);
      }

      const updatedTask = {
        ...task,
        status: nextStatus,
        completedAt: compAt,
        actualMinutes: actMin,
        completedAfterCompassionateMode: nextStatus === 'completed' ? (task.completedAfterCompassionateMode || compassionateMode) : task.completedAfterCompassionateMode
      };

      updateLifeSaverScore(updatedTask, nextStatus);

      setTasks((prev) =>
        prev.map((t) =>
          t.id === id
            ? updatedTask
            : t
        )
      );
    }
  };

  const handleSimulateUrgent = (id: string) => {
    setTasks((prev) =>
      prev.map((task) =>
        task.id === id
          ? { ...task, deadline: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString() }
          : task
      )
    );
  };

  const handleStartThis = (id: string) => {
    const element = document.getElementById(`task-item-${id}`);
    element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTasks(prev => prev.map(t => t.id === id ? { ...t, startedAt: Date.now() } : t));
  };

  const formatDeadline = (isoString: string | null) => {
    if (!isoString) return null;
    try {
      const date = new Date(isoString);
      if (isNaN(date.getTime())) return null;
      return date.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return null;
    }
  };

  const getCategoryStyles = (category: string) => {
    switch (category) {
      case 'writing':
        return 'bg-purple-50 text-purple-700 border-purple-100';
      case 'coding':
        return 'bg-blue-50 text-blue-700 border-blue-100';
      case 'research':
        return 'bg-amber-50 text-amber-700 border-amber-100';
      case 'meeting':
        return 'bg-green-50 text-green-700 border-green-100';
      default:
        return 'bg-slate-50 text-slate-500 border-slate-100';
    }
  };

  const completedCount = tasks.filter((t) => t.status === 'completed').length;

  if (!isAuthenticated) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <div className={`min-h-screen ${compassionateMode ? 'bg-gradient-to-br from-teal-50 via-emerald-50/30 to-sky-50 text-slate-900' : 'bg-gradient-to-br from-slate-50 via-indigo-50/30 to-purple-50 text-slate-900'} flex flex-col justify-between font-sans antialiased transition-all duration-700`}>
      {/* Main Content Area */}
      <main className="flex-1 flex flex-col items-center justify-start py-12 px-4 sm:px-6 gap-6">
        
        {/* Free Time Summary */}
        {freeBusyBlocks.length > 0 && (
          <div className="w-full max-w-4xl bg-indigo-50 border border-indigo-100 rounded-2xl p-6 flex justify-between items-center">
            <h2 className="text-lg font-bold text-indigo-900">Today's Free Time: {480 - (freeBusyBlocks.length * 60)} minutes</h2>
            <div className="flex gap-2">
              {freeBusyBlocks.map((block, i) => (
                <div key={i} className="bg-white rounded-lg px-3 py-1 text-sm font-semibold text-indigo-700 shadow-sm">
                  Busy: {block.start}-{block.end}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Focus Check-In Prompt Card */}
        <AnimatePresence>
          {showFocusPrompt && (
            <motion.div
              id="focus-prompt-container"
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.95 }}
              transition={{ duration: 0.3 }}
              className="w-full max-w-xl bg-gradient-to-r from-indigo-500 to-indigo-600 rounded-xl shadow-md p-6 text-white relative overflow-hidden"
            >
              {/* Background soft lighting blobs */}
              <div className="absolute -right-10 -top-10 w-32 h-32 bg-white/10 rounded-full blur-2xl pointer-events-none" />
              <div className="absolute -left-10 -bottom-10 w-24 h-24 bg-indigo-400/20 rounded-full blur-xl pointer-events-none" />

              {/* Close button to dismiss or skip */}
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined') {
                    sessionStorage.setItem('vibe2ship_session_prompt_shown', 'true');
                  }
                  setShowFocusPrompt(false);
                }}
                className="absolute top-4 right-4 text-white/70 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex flex-col gap-4">
                <div>
                  <span className="text-[10px] font-bold text-indigo-100 uppercase tracking-widest bg-white/10 px-2 py-0.5 rounded-full">
                    Self-Reflection
                  </span>
                  <h2 className="text-lg font-extrabold tracking-tight mt-1">
                    How focused do you feel right now?
                  </h2>
                  <p className="text-xs text-indigo-100/90 mt-0.5">
                    Let's log your current mental flow to track your cognitive peaks.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-4 mt-1">
                  <button
                    type="button"
                    id="focus-btn-low"
                    onClick={() => handleFocusCheckIn('Low')}
                    className="flex flex-col items-center justify-center p-4 bg-white/10 hover:bg-white/20 active:bg-white/30 border border-white/10 rounded-lg transition-all group cursor-pointer"
                  >
                    <span className="text-2xl mb-1 filter drop-shadow-sm group-hover:scale-110 transition-transform duration-200">
                      😵‍💫
                    </span>
                    <span className="text-xs font-bold tracking-tight">Low</span>
                  </button>

                  <button
                    type="button"
                    id="focus-btn-okay"
                    onClick={() => handleFocusCheckIn('Okay')}
                    className="flex flex-col items-center justify-center p-4 bg-white/10 hover:bg-white/20 active:bg-white/30 border border-white/10 rounded-lg transition-all group cursor-pointer"
                  >
                    <span className="text-2xl mb-1 filter drop-shadow-sm group-hover:scale-110 transition-transform duration-200">
                      😐
                    </span>
                    <span className="text-xs font-bold tracking-tight">Okay</span>
                  </button>

                  <button
                    type="button"
                    id="focus-btn-high"
                    onClick={() => handleFocusCheckIn('High')}
                    className="flex flex-col items-center justify-center p-4 bg-white/10 hover:bg-white/20 active:bg-white/30 border border-white/10 rounded-lg transition-all group cursor-pointer"
                  >
                    <span className="text-2xl mb-1 filter drop-shadow-sm group-hover:scale-110 transition-transform duration-200">
                      🔥
                    </span>
                    <span className="text-xs font-bold tracking-tight">High</span>
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div id="task-manager-card" className={`w-full max-w-4xl bg-white rounded-xl shadow-sm border p-6 sm:p-8 transition-all duration-500 grid grid-cols-1 md:grid-cols-2 gap-8 ${compassionateMode ? 'border-emerald-100 shadow-[0_4px_20px_rgba(16,185,129,0.04)]' : 'border-slate-200/80'}`}>
          {/* Header */}
          <div className="col-span-1 md:col-span-2 flex items-center justify-between mb-2 pb-4 border-b border-slate-100">
            <div className="flex items-center space-x-3">
              <div className={`p-2 rounded-xl transition-colors duration-500 ${compassionateMode ? 'bg-emerald-50 text-emerald-600' : 'bg-indigo-50 text-indigo-600'}`}>
                <ClipboardList className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Nova AI</h1>
                  <button
                    type="button"
                    onClick={() => setShowInfoModal(true)}
                    className="p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
                    aria-label="App Information"
                  >
                    <Info className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    id="trigger-focus-checkin-btn"
                    onClick={() => setShowFocusPrompt(true)}
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-lg transition-all duration-200 hover:scale-[1.05] hover:-translate-y-0.5 active:scale-95 cursor-pointer shadow-sm hover:shadow border ${
                      compassionateMode 
                        ? 'border-emerald-200 text-emerald-600 hover:bg-emerald-50' 
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Check in
                  </button>
                </div>
                <p className="text-xs text-slate-500 font-normal">Keep track of your daily flow</p>
              </div>
            </div>
            
            <div className="flex items-center gap-4">
              {tasks.length > 0 && (
                <div className="flex flex-col items-end gap-1.5">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                    {completedCount} / {tasks.length} Done
                  </span>
                  <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <motion.div 
                      initial={false}
                      animate={{ width: `${tasks.length > 0 ? (completedCount / tasks.length) * 100 : 0}%` }}
                      transition={{ type: 'spring', stiffness: 80, damping: 15 }}
                      className={`h-full rounded-full ${compassionateMode ? 'bg-emerald-500' : 'bg-indigo-500'}`}
                    />
                  </div>
                </div>
              )}
              {tasks.length > 0 && (
                <button
                  onClick={() => setIsModalOpen(true)}
                  className={`text-xs font-semibold px-4 py-2 rounded-lg transition-all duration-200 hover:scale-[1.02] hover:-translate-y-0.5 active:scale-[0.98] text-white shadow-sm hover:shadow-md ${
                    compassionateMode 
                      ? 'bg-emerald-600 hover:bg-emerald-700' 
                      : 'bg-indigo-600 hover:bg-indigo-700'
                  }`}
                >
                  What Should I Do Next?
                </button>
              )}
            </div>
          </div>

          {/* Form - Left Column */}
          <div className="col-span-1">
            <form onSubmit={handleAddTask} className="flex flex-col gap-4">
              <textarea
                id="task-input"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={isExtracting ? "Extracting tasks with Gemini..." : "Describe your tasks (e.g., 'Draft meeting notes by Friday, and pair program with Leo tomorrow at 3 PM for 45 mins')"}
                disabled={isExtracting}
                className="w-full bg-slate-50 border border-slate-200 text-sm font-normal rounded-lg px-4 py-3 placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all shadow-sm focus:shadow-md focus:bg-white disabled:opacity-60 disabled:cursor-not-allowed min-h-[96px] resize-y"
                maxLength={1000}
              />
              
              {errorMsg && (
                <div className="flex items-start justify-between bg-red-50 border border-red-100 text-red-700 text-xs rounded-xl p-4">
                  <div className="flex items-center space-x-2">
                    <AlertCircle className="w-4.5 h-4.5 shrink-0 text-red-500" />
                    <span>{errorMsg}</span>
                  </div>
                  <button type="button" onClick={() => setErrorMsg(null)} className="text-red-400 hover:text-red-600 transition-colors shrink-0 ml-2">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <input
                type="file"
                ref={fileInputRef}
                onChange={handleImageUpload}
                accept="image/*"
                className="hidden"
              />
              
              <div className="flex flex-col gap-3">
                <button
                  id="add-task-btn"
                  type="submit"
                  disabled={isExtracting}
                  className="flex items-center justify-center bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg py-3 px-4 font-semibold text-sm transition-all duration-200 hover:scale-[1.01] hover:-translate-y-0.5 active:scale-[0.99] shadow-sm hover:shadow-md hover:shadow-indigo-500/10 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:bg-indigo-400 disabled:cursor-not-allowed w-full"
                >
                  {isExtracting ? (
                    <div className="flex items-center space-x-2">
                      <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      <span>Extracting...</span>
                    </div>
                  ) : (
                    <>
                      <Plus className="w-4 h-4 mr-1.5" />
                      Add Task
                    </>
                  )}
                </button>
                
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={isExtracting}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 flex items-center justify-center bg-white border border-indigo-200 text-slate-600 hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-700 rounded-lg py-2.5 px-3 font-medium text-xs transition-all duration-200 hover:scale-[1.02] hover:-translate-y-0.5 active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60 disabled:cursor-not-allowed shadow-sm hover:shadow-md"
                  >
                    <ImageIcon className="w-3.5 h-3.5 mr-1.5 text-indigo-600" />
                    Add from Photo
                  </button>
                  <button
                    type="button"
                    disabled={isExtracting || isRecording}
                    onClick={startVoiceRecording}
                    className={`flex-1 flex items-center justify-center border ${isRecording ? 'bg-red-50 border-red-200 text-red-700' : 'bg-white border-indigo-200 text-slate-600 hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-700'} rounded-lg py-2.5 px-3 font-medium text-xs transition-all duration-200 hover:scale-[1.02] hover:-translate-y-0.5 active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60 disabled:cursor-not-allowed shadow-sm hover:shadow-md`}
                  >
                    <Mic className={`w-3.5 h-3.5 mr-1.5 ${isRecording ? 'animate-pulse text-red-500' : 'text-indigo-600'}`} />
                    {isRecording ? 'Recording...' : 'Add by Voice'}
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* Task List - Right Column */}
          <div className="col-span-1 space-y-2">
            <AnimatePresence>
              {isExtracting && (
                <motion.div
                  id="extracting-skeleton-card"
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 shadow-sm animate-pulse flex flex-col gap-4"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-slate-200/40 flex items-center justify-center">
                      <svg className="animate-spin h-5 w-5 text-indigo-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                    </div>
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-slate-200 rounded w-1/3"></div>
                      <div className="h-3 bg-slate-200 rounded w-1/2"></div>
                    </div>
                  </div>
                </motion.div>
              )}
              {tasks.length === 0 ? (
                !isExtracting && (
                  <motion.div
                    id="empty-state"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="flex flex-col items-center justify-center py-12 text-center"
                  >
                    <div className="w-12 h-12 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 mb-3 border border-slate-100">
                      <ClipboardList className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-normal text-slate-500">No tasks added yet</p>
                    <p className="text-xs text-slate-400 mt-1">Describe what you need to do above to extract tasks!</p>
                  </motion.div>
                )
              ) : (
                <div className="w-full">
                  {compassionateMode && (loadingCompassionateMessage || compassionateMessage) && (
                    <motion.div
                      id="compassionate-coaching-container"
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="mb-4"
                    >
                      {loadingCompassionateMessage ? (
                        <div className="animate-pulse bg-emerald-50/50 border border-emerald-100/40 rounded-xl p-4 h-20 flex items-center justify-center">
                          <div className="flex items-center space-x-2 text-emerald-600/60 text-xs font-medium">
                            <Sparkles className="w-4 h-4 animate-spin" />
                            <span>Formulating a gentle reminder...</span>
                          </div>
                        </div>
                      ) : (
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.35, ease: "easeOut" }}
                          className="bg-indigo-50/70 border border-indigo-100 rounded-xl p-4 shadow-sm text-left relative overflow-hidden"
                        >
                          <div className="absolute top-0 right-0 p-4 text-emerald-500/10 select-none">
                            <Sparkles className="w-12 h-12" />
                          </div>
                          <div className="flex items-start gap-4 relative z-10">
                            <div className="p-2.5 bg-indigo-100/50 text-indigo-600 rounded-full shrink-0">
                              <Sparkles className="w-5 h-5" />
                            </div>
                            <div className="flex-1 min-w-0 pt-0.5">
                              <h4 className="text-[10px] font-bold text-indigo-600 uppercase tracking-widest mb-1.5">Gentle Reminder</h4>
                              <p className="text-sm text-slate-700 font-normal leading-relaxed">
                                {compassionateMessage}
                              </p>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </motion.div>
                  )}

                  {displayedTasks.length === 0 ? (
                    <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                      <p className="text-sm text-slate-500 font-normal">No tasks yet.</p>
                      <p className="text-xs text-slate-400 mt-1">Add a task and let's get things moving!</p>
                    </div>
                  ) : (
                    displayedTasks.map((task) => (
                  <motion.div
                    key={task.id}
                    id={`task-item-${task.id}`}
                    initial={{ opacity: 0, height: 0, marginTop: 0 }}
                    animate={{ opacity: 1, height: 'auto', marginTop: 8 }}
                    exit={{ opacity: 0, height: 0, marginTop: 0 }}
                    transition={{ type: 'spring', bounce: 0, duration: 0.25 }}
                    className="overflow-hidden"
                  >
                    {compassionateMode && (
                      <div className="text-[10px] font-bold text-emerald-700/80 bg-emerald-50 border border-emerald-100/50 rounded-lg px-2 py-1 mb-2 inline-flex items-center gap-2 self-start">
                        <Sparkles className="w-3.5 h-3.5" />
                        Focus Step: Let's do this small thing first
                      </div>
                    )}
                    <div className={`flex items-start justify-between border rounded-xl p-4 transition-all duration-300 group shadow-sm hover:shadow ${
                      compassionateMode 
                        ? 'bg-emerald-50/40 border-emerald-100/80 hover:bg-emerald-50/60 hover:border-emerald-200' 
                        : 'bg-slate-50 hover:bg-slate-100/70 border-slate-100 hover:border-slate-300'
                    }`}>
                      <div className="flex items-start space-x-3 flex-1 min-w-0">
                        <button
                          id={`toggle-task-${task.id}`}
                          type="button"
                          onClick={() => handleToggleTask(task.id)}
                          className={`transition-all duration-200 hover:scale-110 active:scale-90 focus:outline-none flex-shrink-0 mt-0.5 ${
                            compassionateMode 
                              ? 'text-slate-400 hover:text-emerald-600' 
                              : 'text-slate-400 hover:text-indigo-600'
                          }`}
                        >
                          {task.status === 'completed' ? (
                            <CheckCircle2 className={`w-5 h-5 ${compassionateMode ? 'text-emerald-600' : 'text-indigo-600'}`} />
                          ) : (
                            <Circle className={`w-5 h-5 text-slate-300 ${compassionateMode ? 'hover:text-emerald-400' : 'hover:text-indigo-400'}`} />
                          )}
                        </button>
                        <div className="flex-1 flex flex-col min-w-0">
                          <div className="flex items-start justify-between gap-2 flex-wrap min-w-0">
                            <span
                              className={`text-sm select-none break-words text-left ${
                                task.status === 'completed' ? 'line-through text-slate-400' : 'text-slate-700 font-medium'
                              }`}
                            >
                              {task.title}
                            </span>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border shrink-0 ${getCategoryStyles(task.category)}`}>
                                {task.category}
                              </span>
                              {(import.meta as any).env.DEV && (
                                <button
                                  onClick={() => handleSimulateUrgent(task.id)}
                                  className="text-[10px] bg-amber-100 text-amber-800 rounded px-2 py-0.5 hover:bg-amber-200"
                                >
                                  Simulate Urgent
                                </button>
                              )}
                              {isRescueMode(task) && (
                                <button
                                  onClick={() => {
                                    const startedTask = { ...task, startedAt: task.startedAt || Date.now() };
                                    setFocusedRescueTask(startedTask);
                                    setIsRescueModalOpen(true);
                                    setTasks(prev => prev.map(t => t.id === task.id ? startedTask : t));
                                  }}
                                  className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border shrink-0 bg-red-50 text-red-700 border-red-200 hover:bg-red-100"
                                >
                                  Rescue Mode
                                </button>
                              )}
                            </div>
                          </div>
                          
                          {task.id === topTask?.id && (
                            loadingExplanations[explanationCacheKey] ? (
                              <div className="animate-pulse flex items-center gap-2 mt-1">
                                <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-ping" />
                                <span className="text-[10px] text-slate-400 font-medium">Calculating priority insight...</span>
                              </div>
                            ) : topTaskExplanations[explanationCacheKey] ? (
                              <p className={`text-xs font-medium mt-1 italic ${compassionateMode ? 'text-emerald-700' : 'text-indigo-600'}`}>
                                {topTaskExplanations[explanationCacheKey]}
                              </p>
                            ) : null
                          )}

                          {motivationSuggestions[task.id] && (
                            <div className="bg-indigo-50/70 border border-indigo-100 rounded-lg p-3 mt-2 text-left">
                              <p className="text-xs text-slate-700 font-medium">
                                {motivationSuggestions[task.id]}
                              </p>
                            </div>
                          )}

                           {/* Metadata row */}
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-[11px] text-slate-400">
                            {task.deadline && (
                              <div className="flex items-center space-x-1">
                                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                <span>{formatDeadline(task.deadline)}</span>
                              </div>
                            )}
                            {task.estimatedMinutes !== null && (
                              <div className="flex items-center space-x-1">
                                <Clock className="w-3.5 h-3.5 text-slate-400" />
                                <span>{task.estimatedMinutes} min</span>
                              </div>
                            )}
                            {(task.snoozeCount || 0) > 0 && (
                              <div className="flex items-center text-amber-500 font-medium">
                                <Flame className="w-3 h-3 mr-1" />
                                Snoozed x{task.snoozeCount}
                              </div>
                            )}
                            
                            <button
                              type="button"
                              onClick={() => handleGetTaskHelp(task)}
                              disabled={taskHelpLoading[task.id]}
                              className="text-indigo-600 hover:text-indigo-700 font-semibold cursor-pointer flex items-center gap-0.5 ml-auto bg-indigo-50 hover:bg-indigo-100/80 px-2.5 py-1 rounded-lg transition-all duration-200 hover:scale-[1.03] active:scale-[0.97] shadow-sm hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              <span>✨ Help me with this</span>
                            </button>
                          </div>

                          {taskHelpExpanded[task.id] && (
                            <motion.div 
                              initial={{ opacity: 0, y: 8, height: 0 }}
                              animate={{ opacity: 1, y: 0, height: 'auto' }}
                              exit={{ opacity: 0, y: 8, height: 0 }}
                              transition={{ duration: 0.3, ease: "easeOut" }}
                              className="mt-2.5 p-4 bg-indigo-50/70 border border-indigo-100 rounded-xl text-left overflow-hidden"
                            >
                              <div className="flex items-center justify-between mb-1">
                                <span className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider flex items-center gap-1">
                                  ✨ Task Starter Companion
                                </span>
                                {taskHelpLoading[task.id] && (
                                  <div className="w-3 h-3 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                                )}
                              </div>
                              {taskHelpLoading[task.id] ? (
                                <p className="text-xs text-slate-400 italic animate-pulse">Consulting Gemini for starting tips...</p>
                              ) : (
                                <motion.div
                                  initial={{ opacity: 0 }}
                                  animate={{ opacity: 1 }}
                                  transition={{ duration: 0.25 }}
                                  className="markdown-body"
                                >
                                    <Markdown>{taskHelpResults[task.id]}</Markdown>
                                </motion.div>
                              )}
                            </motion.div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center ml-2 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => handleSnoozeTask(task.id)}
                          className="text-amber-500 hover:text-amber-600 p-2 rounded-lg hover:bg-amber-50 transition-all duration-200 hover:scale-110 active:scale-90 focus:outline-none"
                          title="Snooze task"
                        >
                          <Clock className="w-4 h-4" />
                        </button>
                        <button
                          id={`delete-task-${task.id}`}
                          type="button"
                          onClick={() => handleDeleteTask(task.id)}
                          className="text-slate-400 hover:text-red-500 p-2 rounded-lg hover:bg-red-50 hover:bg-slate-100/80 transition-all duration-200 hover:scale-110 active:scale-90 focus:outline-none"
                          title="Delete task"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))
              )}
            </div>
            )}
            </AnimatePresence>
          </div>
        </div>

        {/* Insights Card */}
        <div id="insights-card" className="w-full max-w-xl bg-indigo-50/70 rounded-xl shadow-sm border border-indigo-100 p-6 sm:p-8 flex flex-col gap-6">
          <div>
            <div className="flex items-center space-x-3 mb-4 pb-3 border-b border-slate-100">
              <div className="p-2 bg-indigo-100/50 text-indigo-600 rounded-xl">
                <Sparkles className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900 tracking-tight">Productivity Insights</h2>
                <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Dynamic Patterns</p>
              </div>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed font-normal">
              {getInsights()}
            </p>
          </div>
        </div>

        {/* Life Saver Score Card */}
        {!compassionateMode && (
          <div id="lifesaver-score-card" className="w-full max-w-xl bg-white rounded-xl shadow-sm border border-slate-200/80 p-6 sm:p-8 flex flex-col gap-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                  <Flame className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900 tracking-tight">Life Saver Score</h2>
                  <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Weekly Accomplishments</p>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center justify-center py-4 bg-slate-50/50 rounded-xl border border-slate-100 p-6">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Points Earned This Week</p>
              <div className="flex items-baseline space-x-2">
                <span className="text-6xl font-black text-emerald-600 tracking-tight">
                  {userProfile.lifeSaverScore?.current || 0}
                </span>
                <span className="text-lg font-bold text-slate-400">pts</span>
              </div>
              <p className="text-xs text-slate-500 font-medium mt-2 text-center max-w-xs">
                Complete tasks early (+10), rescue stuck tasks (+25), or run motivation check-ins (+5) to score points!
              </p>
            </div>

            <div>
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4">Weekly History</h3>
              {userProfile.lifeSaverScore?.history && userProfile.lifeSaverScore.history.length > 0 ? (
                <div className="space-y-4">
                  {/* CSS Bar Chart */}
                  <div className="flex items-end justify-between h-36 gap-4 pt-6 pb-2 px-4 bg-slate-50 rounded-xl border border-slate-100">
                    {(() => {
                      const history = userProfile.lifeSaverScore.history;
                      const maxScore = Math.max(...history.map(h => h.score), 10); // at least scale to 10
                      return history.map((entry, idx) => {
                        const percentage = (entry.score / maxScore) * 100;
                        // Extract the week label like "W25" from "2026-W25"
                        const weekLabel = entry.week.includes('-W') ? entry.week.split('-')[1] : entry.week;
                        return (
                          <div key={idx} className="flex flex-col items-center flex-1 h-full group relative">
                            {/* Tooltip on Hover */}
                            <div className="absolute -top-12 scale-0 group-hover:scale-100 transition-all duration-200 bg-slate-900 text-white text-[10px] font-bold px-2 py-2 rounded-lg shadow-lg z-10 whitespace-nowrap flex flex-col items-center pointer-events-none">
                              <span className="text-slate-400 text-[8px] uppercase">Week {entry.week}</span>
                              <span>{entry.score} pts</span>
                              <div className="w-1.5 h-1.5 bg-slate-900 rotate-45 mt-0.5" />
                            </div>
                            
                            {/* Dynamic Height Bar */}
                            <div className="w-full flex-1 flex flex-col justify-end">
                              <motion.div 
                                initial={{ height: 0 }}
                                animate={{ height: `${Math.max(percentage, 6)}%` }}
                                transition={{ type: 'spring', stiffness: 60, damping: 12, delay: idx * 0.05 }}
                                className="w-full bg-gradient-to-t from-emerald-500 to-teal-400 rounded-t-md group-hover:from-emerald-600 group-hover:to-teal-500 shadow-[0_-2px_10px_rgba(16,185,129,0.1)]"
                              />
                            </div>
                            
                            <span className="text-[10px] font-bold text-slate-500 mt-2 tracking-tight group-hover:text-slate-800 transition-colors">
                              {weekLabel}
                            </span>
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center p-6 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  <p className="text-xs text-slate-400 font-semibold text-center">
                    No historical weeks tracked yet. Keep saving your day to build your streak!
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Badges Showcase Card */}
        {!compassionateMode && (
          <div id="badges-card" className="w-full max-w-xl bg-white rounded-xl shadow-sm border border-slate-200/80 p-6 sm:p-8 flex flex-col gap-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
                  <Award className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900 tracking-tight">Achievements & Badges</h2>
                  <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Unlocked Milestones</p>
                </div>
              </div>
              <div className="bg-indigo-50 text-indigo-700 font-extrabold px-4 py-1 rounded-full text-xs border border-indigo-100">
                {userProfile.badges?.length || 0} / {BADGES_INFO.length} Unlocked
              </div>
            </div>

            {(!userProfile.badges || userProfile.badges.length === 0) ? (
              <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                <p className="text-sm text-slate-500 font-normal">No badges unlocked yet.</p>
                <p className="text-xs text-slate-400 mt-1">Start completing tasks and rescuing your day to earn your first achievement!</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {BADGES_INFO.map((badge) => {
                  const isUnlocked = userProfile.badges?.includes(badge.id);
                  const isNewly = newlyUnlocked.includes(badge.id);

                  return (
                    <motion.div 
                      key={badge.id}
                      initial={{ scale: 1 }}
                      animate={isNewly ? {
                        scale: [1, 1.15, 0.95, 1.05, 1],
                        rotate: [0, 2, -2, 1, 0],
                      } : { scale: 1 }}
                      transition={{ duration: 0.6, ease: "easeOut" }}
                      className={`flex items-start gap-4 p-4 rounded-xl border transition-all duration-300 relative overflow-hidden ${
                        isUnlocked 
                          ? 'bg-gradient-to-br from-indigo-50/40 to-slate-50/10 border-indigo-100/80 shadow-[0_4px_12px_rgba(99,102,241,0.03)] hover:scale-[1.02] hover:shadow-[0_6px_16px_rgba(99,102,241,0.06)]' 
                          : 'bg-slate-50/60 border-slate-200/60 opacity-60 grayscale'
                      }`}
                    >
                      {isUnlocked ? (
                        <div className="absolute top-0 right-0 w-8 h-8 bg-indigo-500/10 rounded-bl-2xl flex items-center justify-center">
                          <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-ping" />
                        </div>
                      ) : (
                        <div className="absolute top-2 right-2 text-slate-400">
                          <Lock className="w-3.5 h-3.5" />
                        </div>
                      )}
                      
                      <span className={`text-2xl select-none filter drop-shadow-sm ${isUnlocked ? 'scale-110' : 'opacity-60'}`}>{badge.emoji}</span>
                      <div className="flex-1 min-w-0">
                        <h4 className={`text-xs font-bold leading-tight ${isUnlocked ? 'text-indigo-950' : 'text-slate-400 font-semibold'}`}>
                          {badge.name}
                        </h4>
                        <p className="text-[10px] text-slate-500 font-medium leading-relaxed mt-1">
                          {badge.desc}
                        </p>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-xl p-6 shadow-xl max-w-sm w-full"
          >
            {tasks.length > 0 && topTask ? (
              <>
                <h2 className="text-base font-semibold mb-2">Next Task: {topTask.title}</h2>
                {loadingExplanations[explanationCacheKey] ? (
                  <div className="animate-pulse space-y-2 mb-6">
                    <div className="h-4 bg-indigo-100 rounded w-full"></div>
                    <div className="h-4 bg-indigo-100 rounded w-5/6"></div>
                  </div>
                ) : (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.98, y: 4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ duration: 0.3, ease: "easeOut" }}
                    className="bg-indigo-50/70 border border-indigo-100 rounded-lg p-4 mb-6 text-left"
                  >
                    <p className="text-sm text-slate-700 font-normal">{topTaskExplanations[explanationCacheKey] || "This task is critical to keep your project moving efficiently."}</p>
                  </motion.div>
                )}
                <div className="flex gap-4">
                  <button
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-200 transition-all duration-200 hover:scale-[1.02] hover:-translate-y-0.5 active:scale-[0.98] hover:shadow"
                  >
                    Close
                  </button>
                  <button
                    onClick={() => {
                      handleStartThis(topTask.id);
                      setIsModalOpen(false);
                    }}
                    className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-all duration-200 hover:scale-[1.02] hover:-translate-y-0.5 active:scale-[0.98] shadow-sm hover:shadow-md hover:shadow-indigo-500/10"
                  >
                    Start This
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2 className="text-base font-semibold mb-2">No Tasks</h2>
                <p className="text-sm text-slate-600 mb-6">Nothing urgent right now — add a task to get started!</p>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="w-full px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-200 transition-all duration-200 hover:scale-[1.01] hover:-translate-y-0.5 active:scale-[0.99] hover:shadow"
                >
                  Close
                </button>
              </>
            )}
          </motion.div>
        </div>
      )}

      <MotivationCheckIn
        isOpen={!!checkInTask}
        onClose={() => setCheckInTask(null)}
        taskTitle={checkInTask?.title || ''}
        onMotivationSelected={handleMotivationSelected}
        isLoading={isFetchingMotivation}
      />

      {isRescueModalOpen && focusedRescueTask && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm flex flex-col items-center justify-center p-4 z-50">
          <div className="w-full bg-indigo-600 text-white py-2 px-4 flex items-center justify-center gap-2 rounded-t-xl font-medium text-sm">
            <BellOff className="w-4 h-4" />
            Focus Mode Active - Notifications Muted
          </div>
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-b-xl p-6 shadow-xl max-w-sm w-full"
          >
            <h2 className="text-xl font-bold mb-1">{focusedRescueTask.title}</h2>
            <p className="text-sm text-slate-500 mb-6">Rescue Mode - Time is running out!</p>
            
            <div className="space-y-3 mb-6">
              {microStepErrors[focusedRescueTask.id] ? (
                <div className="text-center p-4 bg-rose-50 border border-rose-100 rounded-xl space-y-2">
                  <p className="text-xs text-rose-600 font-medium">{microStepErrors[focusedRescueTask.id]}</p>
                  <button
                    onClick={() => {
                      setMicroStepErrors(prev => {
                        const copy = { ...prev };
                        delete copy[focusedRescueTask.id];
                        return copy;
                      });
                      setTasks(prev => prev.map(t => t.id === focusedRescueTask.id ? { ...t, microSteps: undefined } : t));
                    }}
                    className="text-xs px-2 py-2 bg-white border border-rose-200 text-rose-700 rounded-lg hover:bg-rose-100/30 transition-all duration-200 hover:scale-[1.02] hover:-translate-y-0.5 active:scale-[0.98] font-semibold hover:shadow-sm"
                  >
                    Retry Breakdown
                  </button>
                </div>
              ) : focusedRescueTask.microSteps && focusedRescueTask.microSteps.length > 0 ? (
                focusedRescueTask.microSteps.map((step, idx) => (
                  <div key={idx} className="flex items-center gap-4 p-4 bg-indigo-50/70 border border-indigo-100 rounded-lg animate-fadeIn">
                    <div className="w-6 h-6 rounded-full bg-white border border-indigo-200 flex items-center justify-center text-xs font-bold text-indigo-500">
                      {idx + 1}
                    </div>
                    <span className="text-sm text-slate-700 font-normal flex-1">{step.step}</span>
                    <span className="text-xs font-bold text-indigo-500">{step.minutes}m</span>
                  </div>
                ))
              ) : (
                <div className="space-y-3 animate-pulse">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center gap-4 p-4 bg-indigo-50/40 border border-indigo-100/50 rounded-lg">
                      <div className="w-6 h-6 rounded-full bg-indigo-100/80"></div>
                      <div className="h-4 bg-indigo-100/80 rounded flex-1"></div>
                      <div className="w-8 h-4 bg-indigo-100/80 rounded"></div>
                    </div>
                  ))
                }
                  <p className="text-xs text-center text-slate-400 font-medium">Formulating your structured rescue path...</p>
                </div>
              )}
            </div>

            <button
              onClick={() => handleRescueTask(focusedRescueTask)}
              className="w-full px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 mb-3 transition-all duration-200 hover:scale-[1.01] hover:-translate-y-0.5 active:scale-[0.99] shadow-sm hover:shadow-md hover:shadow-indigo-500/10"
            >
              Finish Rescue
            </button>
            <button
              onClick={() => setIsRescueModalOpen(false)}
              className="w-full px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-200 transition-all duration-200 hover:scale-[1.01] hover:-translate-y-0.5 active:scale-[0.99] hover:shadow"
            >
              Back to Dashboard
            </button>
          </motion.div>
        </div>
      )}

      {showInfoModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-xl p-6 sm:p-8 max-w-md w-full shadow-xl relative"
          >
            <button
              onClick={handleCloseInfoModal}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="flex items-center space-x-3 mb-6">
              <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
                <Info className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-bold text-slate-900 tracking-tight">About Vibe2Ship</h2>
            </div>
            <div className="space-y-4 text-sm text-slate-600">
              <ul className="space-y-3 list-disc list-inside">
                <li>
                  <strong className="text-slate-900">Rescue Mode:</strong> Steps in when a task with a deadline is slipping. It breaks it down into micro-steps to save you from procrastinating.
                </li>
                <li>
                  <strong className="text-slate-900">AI Prioritization:</strong> Suggests what to do next based on deadlines, your current focus check-in, and past behavior.
                </li>
                <li>
                  <strong className="text-slate-900">Life Saver Score:</strong> Gamifies your progress. You earn points for finishing tasks, with bonuses for rescuing them at the last minute!
                </li>
                <li>
                  <strong className="text-slate-900">Nudges (Demo):</strong> This demo uses simulated in-app nudges. A full production version would use the Web Push API and a backend scheduler to ping your device in the background.
                </li>
              </ul>
            </div>
            <button
              onClick={handleCloseInfoModal}
              className="mt-8 w-full px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-all duration-200 hover:scale-[1.01] hover:-translate-y-0.5 active:scale-[0.99] shadow-sm hover:shadow-md hover:shadow-indigo-500/10"
            >
              Got it
            </button>
          </motion.div>
        </div>
      )}

      {toast && (
        <div className="fixed top-4 right-4 bg-white p-4 rounded-xl shadow-lg z-[100] border border-slate-200 flex items-center gap-4">
          <AlertCircle className="w-6 h-6 text-indigo-600" />
          <div className="flex-1">
              <p className="text-sm font-normal">{toast.message}</p>
          </div>
          {toast.level === 3 && (
              <button
                onClick={() => {
                  const task = tasks.find(t => t.id === toast.taskId);
                  if (task) {
                      const startedTask = { ...task, startedAt: task.startedAt || Date.now() };
                      setFocusedRescueTask(startedTask);
                      setIsRescueModalOpen(true);
                      setTasks(prev => prev.map(t => t.id === task.id ? startedTask : t));
                      setToast(null);
                  }
                }}
                className="px-4 py-1 bg-indigo-600 text-white text-xs font-bold rounded-lg"
              >
                Start Rescue
              </button>
          )}
        </div>
      )}

      {showSettingsModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-xl p-6 sm:p-8 max-w-md w-full shadow-xl relative"
          >
            <button
              onClick={() => setShowSettingsModal(false)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            
            <div className="flex items-center space-x-3 mb-6">
              <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
                <Settings className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900 tracking-tight">Demo Settings</h2>
                <p className="text-xs text-slate-500">Testing and simulation tools</p>
              </div>
            </div>

            <div className="space-y-6">
              <div className="p-4 bg-indigo-50/50 rounded-xl border border-indigo-100/50 space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Reset Demo Data</h3>
                  <p className="text-xs text-slate-500 mb-3">Clear all tasks, badges, and history. Reloads the page with fresh data.</p>
                </div>
                <button
                  onClick={handleResetDemoData}
                  className="w-full px-4 py-2 bg-red-50 text-red-600 border border-red-200 rounded-lg text-sm font-semibold hover:bg-red-100 transition-colors"
                >
                  Reset All Data
                </button>
              </div>

              <div className="p-4 bg-indigo-50/50 rounded-xl border border-indigo-100/50 space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Simulate Time Passing</h3>
                  <p className="text-xs text-slate-500 mb-3">Advance all task deadlines to test the Rescue Mode nudges and AI prioritization.</p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex-1 flex flex-col gap-1">
                    <input 
                      type="range" 
                      min="1" max="48" step="1" 
                      value={simulationHours}
                      onChange={(e) => setSimulationHours(parseInt(e.target.value))}
                      className="w-full"
                    />
                    <div className="flex justify-between text-[10px] text-slate-400 font-medium px-1">
                      <span>1h</span>
                      <span>48h</span>
                    </div>
                  </div>
                  <div className="w-12 text-center text-sm font-bold text-slate-700 bg-white border border-slate-200 py-1 rounded-md">
                    {simulationHours}h
                  </div>
                </div>
                <button
                  onClick={handleSimulateTime}
                  className="w-full px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-all duration-200 hover:scale-[1.01] hover:-translate-y-0.5 active:scale-[0.99] shadow-sm hover:shadow-md hover:shadow-indigo-500/10 mt-2"
                >
                  Advance Time
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Footer */}
      <footer className="py-6 text-center border-t border-slate-100 relative">
        <p className="text-xs text-slate-400 font-medium">Simple Task Manager</p>
        <button
          onClick={handleConnectCalendarDemo}
          className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg transition-colors"
          title="Connect Calendar (Demo)"
        >
          <Calendar className="w-4 h-4" />
        </button>
        <button
          onClick={() => setShowSettingsModal(true)}
          className="absolute right-6 top-1/2 -translate-y-1/2 p-2 text-slate-300 hover:text-slate-500 hover:bg-slate-100 rounded-full transition-all duration-200 hover:scale-110 active:scale-95"
          aria-label="Demo Settings"
        >
          <Settings className="w-4 h-4" />
        </button>
      </footer>
    </div>
  );
}

