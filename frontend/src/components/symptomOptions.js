import { Activity, Cloud, Droplets, Flower2, Heart, Moon, Sparkles, Smile, Wind, Zap } from 'lucide-react';

export const SYMPTOM_OPTIONS = [
  { name: 'Abdominal cramps', icon: Activity },
  { name: 'Acne', icon: Sparkles },
  { name: 'Fatigue', icon: Zap },
  { name: 'Bloating', icon: Cloud },
  { name: 'Headache', icon: Flower2 },
  { name: 'Mood changes', icon: Smile },
  { name: 'Stress', icon: Wind },
  { name: 'Sleep disturbances', icon: Moon },
  { name: 'Hair thinning', icon: Flower2 },
  { name: 'Breast tenderness', icon: Heart },
  { name: 'Back pain', icon: Activity },
  { name: 'Other', icon: Droplets },
];

export const SYMPTOM_SEVERITIES = ['Mild', 'Moderate', 'Severe'];
