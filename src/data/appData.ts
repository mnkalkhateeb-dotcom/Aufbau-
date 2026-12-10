import { db } from './db';
import type { Achievement, Adjustment, CheckIn, DayLog, Exercise, Food, FoodEntry, MealTemplate, Measurement, PlanDay, PlanExercise, Profile, Recipe, ReminderLog, Session, Settings, TargetEntry, WeeklyReport, WeightEntry } from './types';

export interface AppData {
  profile: Profile; settings: Settings; weights: WeightEntry[]; checkins: CheckIn[]; dayLogs: DayLog[]; foods: Food[]; foodLog: FoodEntry[];
  recipes: Recipe[]; templates: MealTemplate[]; targets: TargetEntry[]; adjustments: Adjustment[]; exercises: Exercise[]; planDays: PlanDay[];
  planExercises: PlanExercise[]; sessions: Session[]; measurements: Measurement[]; reports: WeeklyReport[]; achievements: Achievement[]; reminderLog: ReminderLog[];
}
/** Lädt alle (leichtgewichtigen) Tabellen. Fotos (Blobs) werden separat gelesen. */
export async function loadAll(): Promise<AppData | null> {
  const [profile, settings] = await Promise.all([db.profile.get('me'), db.settings.get('settings')]);
  if (!profile || !settings) return null;
  const [weights, checkins, dayLogs, foods, foodLog, recipes, templates, targets, adjustments, exercises, planDays, planExercises, sessions, measurements, reports, achievements, reminderLog] = await Promise.all([
    db.weights.orderBy('date').toArray(), db.checkins.orderBy('date').toArray(), db.dayLogs.toArray(), db.foods.toArray(), db.foodLog.toArray(), db.recipes.toArray(), db.templates.toArray(),
    db.targets.toArray(), db.adjustments.orderBy('createdAt').toArray(), db.exercises.toArray(), db.planDays.orderBy('weekday').toArray(), db.planExercises.toArray(), db.sessions.orderBy('date').toArray(),
    db.measurements.orderBy('date').toArray(), db.reports.toArray(), db.achievements.toArray(), db.reminderLog.toArray(),
  ]);
  return { profile, settings, weights, checkins, dayLogs, foods, foodLog, recipes, templates, targets, adjustments, exercises, planDays, planExercises, sessions, measurements, reports, achievements, reminderLog };
}
