import type { AdjustRules, PlanDay, PlanExercise, Profile, Recipe, ReminderCfg, Settings, TargetEntry } from './types';
import { DEFAULT_RULES } from '../lib/calorieAdjust';
import { FOOD_BY_ID } from './foods';
import { dateKey } from '../lib/dates';

export const defaultReminders = (): ReminderCfg[] => [
  { id: 'weight', label: 'Gewicht', time: '07:30', enabled: true, message: 'Guten Morgen. Wie viel wiegst du heute?', rule: 'weightMissing' },
  { id: 'checkin', label: 'Täglicher Check-in', time: '08:00', enabled: true, message: 'Zeit für deinen täglichen Check-in.', rule: 'checkinMissing' },
  { id: 'lunch', label: 'Mittagessen', time: '12:30', enabled: true, message: 'Vergiss nicht, dein Mittagessen einzutragen.', rule: 'lunchMissing' },
  { id: 'pre', label: 'Pre-Workout-Mahlzeit', time: '16:30', enabled: true, message: 'Hast du deine Pre-Workout-Mahlzeit eingeplant?', rule: 'trainingDayNoPre' },
  { id: 'training', label: 'Training', time: '18:30', enabled: true, message: 'Dein heutiges Training steht an.', rule: 'trainingPending' },
  { id: 'macros', label: 'Tagesbilanz', time: '21:30', enabled: true, message: 'Prüfe deine verbleibenden Kalorien und Makronährstoffe.', rule: 'macrosOpen' },
  { id: 'creatine', label: 'Kreatin', time: '22:00', enabled: true, message: 'Hast du dein Kreatin bereits genommen?', rule: 'creatineMissing' },
  { id: 'weekly', label: 'Wochenbericht (Sonntag)', time: '19:00', enabled: true, weekdays: [7], message: 'Dein Wochenbericht ist da: Gewichtstrend, Kalorienanpassung, Trainingsfortschritt – und bitte den Bauchumfang messen.', rule: 'weeklyReport' },
];

export function defaultSettings(): Settings {
  return {
    id: 'settings', theme: 'dark', timezone: 'Europe/Vienna', macroMode: 'manual', proteinPerKg: 2.0, fatMode: 'pct', fatPct: 25, fatPerKg: 1.1,
    autoCalorieAdjust: false, adjustRules: { ...DEFAULT_RULES } as AdjustRules, periodization: true, waterTargetMl: 3000, sleepTargetH: 8, creatineDoseG: 5,
    reminders: defaultReminders(), quietHours: { enabled: false, from: '23:00', to: '06:30' }, minGapMin: 20,
    restSound: true, restVibrate: true, keepAwake: true, onlineFood: false, onboardingDone: false, reducedMotion: false,
  };
}
export function defaultProfile(today = dateKey()): Profile {
  return {
    id: 'me', name: '', ageFallback: 24, sex: 'male', heightCm: 176, startWeightKg: 65, startDate: today, bodyFatMin: 12, bodyFatMax: 15,
    level: 'beginner', injuries: '', trainingDaysPerWeek: 5, maxSessionMinutes: 90, gym: 'FITINN Innsbruck, Höttinger Au',
    goalText: 'Maximaler natürlicher Muskelaufbau – alle Muskelgruppen gleichmäßig', phase: 'bulk',
    goalWeights: { first: 70, second: 75 }, gainPctMin: 0.25, gainPctMax: 0.5, createdAt: Date.now(),
  };
}
export const START_TARGET = { kcal: 2800, protein: 140, carbs: 380, fat: 80 };
export const startTarget = (today = dateKey()): TargetEntry => ({
  id: 'target-start', effectiveFrom: '1970-01-01', ...START_TARGET, reason: 'Startziel (Ausgangswerte aus deinem Profil)', source: 'start', createdAt: 0,
});

export const PLAN_DAYS: PlanDay[] = [
  { id: 'd1', weekday: 1, name: 'Push', focus: 'Brust · Schultern · Trizeps', type: 'train' },
  { id: 'd2', weekday: 2, name: 'Pull', focus: 'Rücken · hintere Schulter · Bizeps', type: 'train' },
  { id: 'd3', weekday: 3, name: 'Regeneration', focus: 'Erholung', type: 'rest' },
  { id: 'd4', weekday: 4, name: 'Legs A', focus: 'Quadrizeps · Beinbeuger · Gesäß · Waden · Bauch', type: 'train' },
  { id: 'd5', weekday: 5, name: 'Upper', focus: 'Oberkörper komplett', type: 'train' },
  { id: 'd6', weekday: 6, name: 'Lower', focus: 'Beine · Gesäß · Waden · Bauch', type: 'train' },
  { id: 'd7', weekday: 7, name: 'Regeneration', focus: 'Erholung', type: 'rest' },
];
// [Tag, Übung, Sätze, Wdh min, Wdh max, Pause s]  – Pausen für nicht im Auftrag genannte Übungen sind Standardwerte (Verbund 150 s, Isolation 90–120 s)
const P: [string, string, number, number, number, number][] = [
  ['d1', 'chest-press', 3, 6, 10, 180], ['d1', 'incline-press', 3, 8, 12, 180], ['d1', 'butterfly', 2, 10, 15, 120], ['d1', 'shoulder-press', 2, 8, 12, 120],
  ['d1', 'lateral-raise', 3, 12, 20, 90], ['d1', 'overhead-triceps', 3, 10, 15, 120], ['d1', 'seated-dip', 2, 8, 12, 120],
  ['d2', 'lat-pulldown', 3, 8, 12, 150], ['d2', 't-bar-row', 3, 8, 12, 150], ['d2', 'low-row', 2, 10, 15, 120], ['d2', 'reverse-butterfly', 3, 12, 20, 90],
  ['d2', 'biceps-curl-machine', 3, 8, 12, 120], ['d2', 'cable-hammer', 2, 10, 15, 90],
  ['d4', 'pendulum-squat', 3, 8, 12, 180], ['d4', 'seated-leg-curl', 3, 10, 15, 120], ['d4', 'leg-extension', 2, 10, 15, 90], ['d4', 'hip-thrust', 2, 8, 12, 150],
  ['d4', 'standing-calf', 3, 10, 20, 90], ['d4', 'ab-crunch', 3, 10, 20, 90],
  ['d5', 'incline-press', 3, 8, 12, 180], ['d5', 'lat-pulldown', 3, 8, 12, 150], ['d5', 'chest-press', 2, 8, 12, 150], ['d5', 'seated-row', 3, 8, 12, 150],
  ['d5', 'lateral-raise', 3, 12, 20, 90], ['d5', 'reverse-butterfly', 2, 12, 20, 90], ['d5', 'biceps-curl-machine', 3, 8, 12, 120], ['d5', 'triceps-pushdown', 3, 10, 15, 120],
  ['d6', 'smith-rdl', 3, 8, 12, 180], ['d6', 'leg-press', 3, 10, 15, 150], ['d6', 'seated-leg-curl', 2, 10, 15, 120], ['d6', 'leg-extension', 2, 12, 15, 90],
  ['d6', 'adductor', 2, 12, 20, 90], ['d6', 'calf-raise', 3, 10, 20, 90], ['d6', 'ab-crunch', 3, 10, 20, 90],
];
export const PLAN_EXERCISES: PlanExercise[] = P.map(([dayId, exerciseId, sets, repMin, repMax, restSec], i) => ({ id: `pe${i + 1}`, dayId, exerciseId, order: P.slice(0, i).filter(x => x[0] === dayId).length, sets, repMin, repMax, restSec }));
/** Pausenzeiten, die der Nutzer im Auftrag explizit genannt hat (Rest = Standardwerte, bitte mit dem PDF abgleichen) */
export const GIVEN_REST_IDS = new Set(['pe1', 'pe2', 'pe3', 'pe4', 'pe5', 'pe6', 'pe7']);

export function shakeRecipe(): Recipe {
  const ing = (foodId: string, grams: number, label: string) => { const f = FOOD_BY_ID.get(foodId)!; return { foodId, name: f.name, grams, per100: f.per100, unit: f.unit, label }; };
  return {
    id: 'recipe-shake', name: 'Aufbau-Shake', servings: 1, favorite: true, createdAt: 0,
    notes: 'Typischer Aufbau-Shake. Zutaten und Mengen sind frei bearbeitbar; Nährwerte werden aus den Zutaten berechnet.',
    ingredients: [ing('haferflocken', 60, '60 g'), ing('milch', 250, '250 ml'), ing('whey', 25, '25 g'), ing('banane', 120, '1 Banane'), ing('honig', 15, '15 g')],
  };
}
