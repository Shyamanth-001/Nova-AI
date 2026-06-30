export interface Task {
  id: string;
  title: string;
  priorityScore: number; // 0-100
  deadline: string;
  estimatedTime: string;
  aiConfidence: number; // 0-1
  completionProbability: number; // 0-1
  difficulty: 'Low' | 'Medium' | 'High';
  recommendation: string;
  riskLevel: 'Low' | 'Medium' | 'High';
  status: 'Pending' | 'In Progress' | 'Completed';
}

export interface AnalyticsData {
  label: string;
  value: number;
}
