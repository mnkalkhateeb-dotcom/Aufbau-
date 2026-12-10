/** Zentrale Datentypen. Alle Datumsangaben sind lokale Tagesschlüssel "YYYY-MM-DD" (Zeitzone aus den Einstellungen). */
export type DateKey = string;
export type Sex = 'male' | 'female';
export type Phase = 'bulk' | 'maintain' | 'cut';
export type MuscleId =
  | 'chest' | 'lats' | 'upperBack' | 'lowerBack' | 'frontDelt' | 'sideDelt' | 'rearDelt'
  | 'biceps' | 'triceps' | 'forearms' | 'abs' | 'quads' | 'hamstrings' | 'glutes' | 'adductors' | 'calves';

export interface Profile {
  id: 'me';
  name: string;
  birthDate?: DateKey;      // wenn gesetzt → Alter wird automatisch berechnet
  ageFallback: number;      // genutzt, solange kein Geburtsdatum hinterlegt ist
  sex: Sex;
  heightCm: number;
  startWeightKg: number;
  startDate: DateKey;       // Beginn der Aufbauphase (Tag 1)
  bodyFatMin?: number;
  bodyFatMax?: number;
  level: 'beginner' | 'intermediate' | 'advanced';
  injuries: string;
  trainingDaysPerWeek: number;
  maxSessionMinutes: number;
  gym: string;
  goalText: string;
  phase: Phase;
  goalWeights: { first: number; second: number; longTerm?: number };
  gainPctMin: number;       // % Körpergewicht pro Woche (Untergrenze Zielbereich)
  gainPctMax: number;
  createdAt: number;
}

export interface AdjustRules {
  minObservationDays: number;       // vor der ersten Anpassung
  minWeighInsPerWeek: number;
  minDocumentedDaysOf14: number;
  minAdherence: number;             // Anteil Ø-Aufnahme / Ziel, darunter keine Erhöhung
  cooldownDays: number;             // nach einer Änderung
  lossKcal: number;                 // Gewichtsverlust trotz Zielerreichung
  veryLowKcal: number;              // < 0,15 %
  lowKcal: number;                  // 0,15–<0,25 %
  highReduceKcalMin: number;        // > 0,7 %
  highReduceKcalMax: number;
  veryLowPct: number;
  lowPct: number;
  highPct: number;
  tooFastPct: number;
  outlierKg: number;
}

export interface ReminderCfg { id: string; label: string; time: string; enabled: boolean; message: string; weekdays?: number[]; rule: string }

export interface Settings {
  id: 'settings';
  theme: 'dark' | 'light' | 'system';
  timezone: string;
  macroMode: 'manual' | 'auto';
  proteinPerKg: number;
  fatMode: 'pct' | 'perKg';
  fatPct: number;
  fatPerKg: number;
  autoCalorieAdjust: boolean;
  adjustRules: AdjustRules;
  periodization: boolean;
  waterTargetMl: number;
  sleepTargetH: number;
  creatineDoseG: number;
  reminders: ReminderCfg[];
  quietHours: { enabled: boolean; from: string; to: string };
  minGapMin: number;
  restSound: boolean;
  restVibrate: boolean;
  keepAwake: boolean;
  onlineFood: boolean;        // ausdrückliche Zustimmung für Open-Food-Facts-Abfragen
  onboardingDone: boolean;
  reducedMotion: boolean;
  lastBackupAt?: number;
  lastMacroUpdate?: DateKey;
}

export interface WeightEntry { date: DateKey; kg: number; ts: number; note?: string }

export interface CheckIn {
  date: DateKey;
  weightKg?: number;
  sleepHours?: number;
  sleepQuality?: number;   // 1–5
  recovery?: number;       // 1–5 (5 = sehr erholt)
  soreness?: number;       // 1–5 (5 = sehr starker Muskelkater)
  soreMuscles?: MuscleId[];
  energy?: number;
  stress?: number;         // 5 = sehr gestresst
  pain?: boolean;
  painNote?: string;
  steps?: number;
  skipped?: boolean;
  updatedAt: number;
}

export interface DayLog { date: DateKey; waterMl: number; creatine: boolean; creatineTs?: number; nutritionComplete?: boolean }

export interface Nutrients {
  kcal: number; protein: number; carbs: number; fat: number;
  fiber?: number; sugar?: number; satFat?: number; salt?: number;
}

export type FoodSource = 'builtin' | 'custom' | 'off';
export interface Food {
  id: string; name: string; brand?: string; barcode?: string;
  unit: 'g' | 'ml';
  per100: Nutrients;
  servingG?: number; servingName?: string;
  source: FoodSource;
  favorite?: boolean;
  state?: 'roh' | 'gekocht';
  pairId?: string;           // verknüpfter Roh-/Gekocht-Eintrag
  cookFactor?: number;       // gekochtes Gewicht je 1 g Rohgewicht (nur am Roh-Eintrag)
  lastUsed?: number;
  createdAt?: number;
}

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'pre' | 'post';
export interface FoodEntry extends Nutrients {
  id: string; date: DateKey; slot: MealSlot; name: string;
  amount: number; unit: 'g' | 'ml' | 'Portion';
  foodId?: string; recipeId?: string;
  estimate?: boolean; quick?: boolean; photoId?: string; note?: string;
  createdAt: number;
}

export interface RecipeIngredient { foodId?: string; name: string; grams: number; per100: Nutrients; unit: 'g' | 'ml'; label?: string }
export interface Recipe { id: string; name: string; ingredients: RecipeIngredient[]; servings: number; favorite?: boolean; notes?: string; createdAt: number }
export interface MealTemplate { id: string; name: string; slot: MealSlot; items: Omit<FoodEntry, 'id' | 'date' | 'slot' | 'createdAt'>[]; createdAt: number }

export interface TargetEntry {
  id: string; effectiveFrom: DateKey;
  kcal: number; protein: number; carbs: number; fat: number;
  reason: string;
  source: 'start' | 'manual' | 'recommendation' | 'auto' | 'undo' | 'macro-auto' | 'phase';
  createdAt: number;
}

export interface Adjustment {
  id: string; createdAt: number; asOf: DateKey;
  status: 'pending' | 'accepted' | 'declined' | 'custom' | 'auto' | 'undone' | 'superseded';
  deltaKcal: number; baseKcal: number; toKcal: number;
  optional?: boolean;
  headline: string; explanation: string[];
  metrics: Record<string, number | string | null>;
  appliedTargetId?: string;
  resolvedAt?: number;
}

export type LoadMode = 'total' | 'perSide' | 'pin' | 'perHand' | 'assisted' | 'bodyweight';
export type MachineStatus = 'confirmed' | 'comparison' | 'unconfirmed';

export interface Exercise {
  id: string; nameDe: string; nameEn: string;
  art: string;                     // Schlüssel der Geräte-Illustration
  primary: MuscleId[]; secondary: MuscleId[];
  howTo: string[]; mistakes: string[];
  loadMode: LoadMode; weightStep: number; stack?: number[]; barKg?: number;
  startHint?: string;
  machineModel: string; machineNumber: string; machineStatus: MachineStatus;
  seat: string; grip: string; techniqueNote: string;
  photoId?: string;
  custom?: boolean; archived?: boolean;
}

export interface PlanDay { id: string; weekday: number; name: string; focus: string; type: 'train' | 'rest'; note?: string }
export interface PlanExercise { id: string; dayId: string; exerciseId: string; order: number; sets: number; repMin: number; repMax: number; restSec: number; note?: string }

export type SetType = 'warmup' | 'work' | 'drop';
export interface LoggedSet { id: string; type: SetType; weight: number; reps: number; rir?: number; done: boolean; ts?: number }
export interface SessionExercise {
  id: string; exerciseId: string; nameDe: string; nameEn: string; art: string;
  primary: MuscleId[]; secondary: MuscleId[];
  loadMode: LoadMode; weightStep: number; stack?: number[]; barKg?: number;
  machineKey: string;
  plannedSets: number; repMin: number; repMax: number; restSec: number; targetRir: string;
  order: number; skipped?: boolean; replacedFrom?: string;
  note?: string; techniqueOk: boolean; pain: boolean;
  sets: LoggedSet[];
  rec?: { weight?: number; reps?: string; headline: string; reason: string; kind: string };
}
export interface Session {
  id: string; date: DateKey; planDayId: string; dayName: string; weekday: number;
  startedAt: number; endedAt?: number; pausedMs: number; pausedAt?: number;
  status: 'active' | 'completed' | 'aborted';
  exercises: SessionExercise[];
  currentIdx: number;
  rest?: { endsAt: number; total: number };
  note?: string; programWeek: number; bodyKg?: number;
}

export interface Measurement {
  id: string; date: DateKey;
  bodyFat?: number; waist?: number; chest?: number; shoulders?: number;
  armL?: number; armR?: number; forearm?: number; hip?: number; thigh?: number; calf?: number;
}
export interface ProgressPhoto { id: string; date: DateKey; view: 'front' | 'side' | 'back' | 'exercise' | 'meal'; blob: Blob; weightKg?: number; note?: string; createdAt: number }

export interface WeeklyReport { weekStart: DateKey; generatedAt: number; data: unknown }
export interface Achievement { id: string; unlockedAt: number; date: DateKey; detail?: string }
export interface ReminderLog { key: string; firedAt: number }
export interface Meta { key: string; value: unknown }
