import Dexie, { Table } from 'dexie';
import type { Achievement, Adjustment, CheckIn, DayLog, Exercise, Food, FoodEntry, MealTemplate, Measurement, Meta, PlanDay, PlanExercise, ProgressPhoto, Profile, Recipe, ReminderLog, Session, Settings, TargetEntry, WeeklyReport, WeightEntry } from './types';

export class AufbauDB extends Dexie {
  profile!: Table<Profile, string>;
  settings!: Table<Settings, string>;
  weights!: Table<WeightEntry, string>;
  checkins!: Table<CheckIn, string>;
  dayLogs!: Table<DayLog, string>;
  foods!: Table<Food, string>;
  foodLog!: Table<FoodEntry, string>;
  recipes!: Table<Recipe, string>;
  templates!: Table<MealTemplate, string>;
  targets!: Table<TargetEntry, string>;
  adjustments!: Table<Adjustment, string>;
  exercises!: Table<Exercise, string>;
  planDays!: Table<PlanDay, string>;
  planExercises!: Table<PlanExercise, string>;
  sessions!: Table<Session, string>;
  measurements!: Table<Measurement, string>;
  photos!: Table<ProgressPhoto, string>;
  reports!: Table<WeeklyReport, string>;
  achievements!: Table<Achievement, string>;
  reminderLog!: Table<ReminderLog, string>;
  meta!: Table<Meta, string>;

  constructor(name = 'aufbau-db') {
    super(name);
    this.version(1).stores({
      profile: 'id', settings: 'id', weights: 'date', checkins: 'date', dayLogs: 'date',
      foods: 'id, name, barcode, favorite, lastUsed, source', foodLog: 'id, date, slot', recipes: 'id', templates: 'id',
      targets: 'id, effectiveFrom', adjustments: 'id, status, createdAt', exercises: 'id',
      planDays: 'id, weekday', planExercises: 'id, dayId', sessions: 'id, date, status',
      measurements: 'id, date', photos: 'id, date, view', reports: 'weekStart', achievements: 'id', reminderLog: 'key', meta: 'key',
    });
  }
}
export let db = new AufbauDB();
/** Nur für Tests: frische Datenbank */
export function resetDbForTests(name = 'test-' + Math.random().toString(36).slice(2)) { db = new AufbauDB(name); return db; }

export const TABLES = ['profile', 'settings', 'weights', 'checkins', 'dayLogs', 'foods', 'foodLog', 'recipes', 'templates', 'targets', 'adjustments', 'exercises', 'planDays', 'planExercises', 'sessions', 'measurements', 'reports', 'achievements', 'reminderLog', 'meta'] as const;
export type TableName = typeof TABLES[number];
