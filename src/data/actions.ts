import { startSession } from './services';
import { go } from '../hooks/useRoute';
import { dateKey } from '../lib/dates';
export async function startTraining(dayId: string, today = dateKey()) { await startSession(dayId, today); go('/training/session'); }
