/** Local study state shared by the active quiz, Today, and flashcard pages.
 * No migration, new backend request, or raw source-document content is involved.
 */
export const QUIZ_DRAFT_KEY = 'studybuddy_quiz_draft_v1';
export const QUIZ_HISTORY_KEY = 'studybuddy_quiz_history';
export const RECALL_DECKS_KEY = 'studybuddy_flashcard_decks';
export type StudyStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export type QuizDifficulty = 'easy' | 'medium' | 'hard';

export interface StudyQuizQuestion {
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
  userAnswer?: number;
}
export interface QuizDraft {
  version: 1;
  id: string;
  topic: string;
  difficulty: QuizDifficulty;
  sourceName: string;
  questions: StudyQuizQuestion[];
  currentIndex: number;
  elapsedMs: number;
  status: 'active' | 'completed';
  finishedAt?: number;
}
export type DraftRead =
  | { kind: 'empty'; raw: null }
  | { kind: 'ready'; raw: string; draft: QuizDraft }
  | { kind: 'invalid'; raw: string }
  | { kind: 'unavailable' };

export interface RecallCard {
  id: string;
  front: string;
  back: string;
  deckId: string;
  nextReview: string | Date;
  interval: number;
  ease: number;
  reviews: number;
  sourceName?: string;
  reviewDates?: string[];
}
export interface RecallDeck {
  id: string;
  name: string;
  description: string;
  cards: RecallCard[];
  createdAt: string | Date;
}

export function validQuestions(value: unknown, count: number): value is StudyQuizQuestion[] {
  return Array.isArray(value) && value.length === count && value.every(q => q &&
    typeof q.question === 'string' && !!q.question.trim() &&
    Array.isArray(q.options) && q.options.length >= 2 &&
    q.options.every((option: unknown) => typeof option === 'string' && !!option.trim()) &&
    Number.isInteger(q.correctAnswer) && q.correctAnswer >= 0 && q.correctAnswer < q.options.length &&
    typeof q.explanation === 'string');
}

function validDraft(value: unknown): value is QuizDraft {
  if (!value || typeof value !== 'object') return false;
  const draft = value as QuizDraft;
  const questions = draft.questions;
  if (draft.version !== 1 || typeof draft.id !== 'string' || !draft.id ||
      typeof draft.topic !== 'string' || !draft.topic.trim() || draft.topic.length > 200 ||
      !['easy', 'medium', 'hard'].includes(draft.difficulty) || typeof draft.sourceName !== 'string' ||
      !Array.isArray(questions) || questions.length < 3 || questions.length > 10 ||
      !validQuestions(questions, questions.length) || !Number.isInteger(draft.currentIndex) ||
      draft.currentIndex < 0 || draft.currentIndex >= questions.length ||
      !Number.isFinite(draft.elapsedMs) || draft.elapsedMs < 0 ||
      !['active', 'completed'].includes(draft.status)) return false;

  const answered = (q: StudyQuizQuestion) => Number.isInteger(q.userAnswer) &&
    q.userAnswer! >= 0 && q.userAnswer! < q.options.length;
  if (questions.some(q => q.userAnswer !== undefined && !answered(q))) return false;
  if (draft.status === 'completed') {
    return draft.currentIndex === questions.length - 1 && questions.every(answered) &&
      Number.isFinite(draft.finishedAt) && draft.finishedAt! > 0;
  }
  // Native quiz flow answers all preceding questions and cannot skip ahead.
  return questions.every((q, index) => index < draft.currentIndex ? answered(q)
    : index > draft.currentIndex ? q.userAnswer === undefined : true);
}

export function readQuizDraft(storage: StudyStorage = localStorage): DraftRead {
  let raw: string | null;
  try { raw = storage.getItem(QUIZ_DRAFT_KEY); } catch { return {kind: 'unavailable'}; }
  if (raw === null) return {kind: 'empty', raw};
  try {
    const draft: unknown = JSON.parse(raw);
    if (validDraft(draft)) return {kind: 'ready', raw, draft};
  } catch { /* keep invalid bytes until deliberate user action */ }
  return {kind: 'invalid', raw};
}

/** Expected raw state is a best-effort check against changes from another tab. */
export function writeQuizDraft(draft: QuizDraft, expected: string | null, storage: StudyStorage = localStorage): string {
  if (!validDraft(draft)) throw new Error('Invalid quiz state.');
  if (storage.getItem(QUIZ_DRAFT_KEY) !== expected) throw new Error('Saved quiz changed in another tab. Reload to recover it.');
  const raw = JSON.stringify(draft);
  storage.setItem(QUIZ_DRAFT_KEY, raw);
  return raw;
}

export function clearQuizDraft(expected: string | null, storage: StudyStorage = localStorage): void {
  if (storage.getItem(QUIZ_DRAFT_KEY) !== expected) throw new Error('Saved quiz changed in another tab. Reload to recover it.');
  storage.removeItem(QUIZ_DRAFT_KEY);
}

export function readArray<T>(key: string, storage: Pick<Storage, 'getItem'> = localStorage): T[] {
  const raw = storage.getItem(key);
  if (raw === null) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error('Stored data is unreadable. Existing data was not changed.');
  return parsed as T[];
}

export function appendQuizResult(draft: QuizDraft, storage: StudyStorage = localStorage): void {
  if (!validDraft(draft) || draft.status !== 'completed') throw new Error('Complete every question first.');
  const history = readQuizHistory(storage);
  // Stable attempt ID makes completion idempotent after a reload or partial write.
  const existing = history.find(item => item['id'] === draft.id);
  const correct = draft.questions.filter(q => q.userAnswer === q.correctAnswer).length;
  const entry = {
    id: draft.id, topic: draft.topic, difficulty: draft.difficulty,
    score: Math.round(correct / draft.questions.length * 100),
    correctAnswers: correct, totalQuestions: draft.questions.length, timestamp: draft.finishedAt!,
    timeTaken: Math.max(0, Math.round(draft.elapsedMs / 60000)),
    sourceName: draft.sourceName || undefined
  };
  if (existing) {
    if (existing['score'] !== entry.score || existing['totalQuestions'] !== entry.totalQuestions ||
        existing['timestamp'] !== entry.timestamp || existing['topic'] !== entry.topic) {
      throw new Error('This attempt was completed differently in another tab. Existing history was preserved.');
    }
    return;
  }
  history.push(entry);
  storage.setItem(QUIZ_HISTORY_KEY, JSON.stringify(history));
}

export function readRecallDecks(storage: StudyStorage = localStorage): RecallDeck[] {
  const decks = readArray<RecallDeck>(RECALL_DECKS_KEY, storage);
  if (decks.some(deck => !deck || typeof deck.id !== 'string' || typeof deck.name !== 'string' ||
      !Array.isArray(deck.cards) || deck.cards.some(card => !card ||
        typeof card.id !== 'string' || typeof card.front !== 'string' || typeof card.back !== 'string' ||
        card.deckId !== deck.id || (typeof card.nextReview !== 'string' && !(card.nextReview instanceof Date)) || !Number.isFinite(new Date(card.nextReview).getTime()) ||
        !Number.isFinite(card.reviews) || card.reviews < 0 ||
        (card.reviewDates !== undefined && (!Array.isArray(card.reviewDates) || card.reviewDates.some(date => typeof date !== 'string' || !Number.isFinite(new Date(date).getTime()))))))) {
    throw new Error('Recall decks are unreadable. Existing decks were not changed.');
  }
  return decks;
}

export function dueCards(deck: RecallDeck, now = Date.now()): RecallCard[] {
  return deck.cards.filter(card => new Date(card.nextReview).getTime() <= now);
}

export function saveMissedQuestions(draft: QuizDraft, storage: StudyStorage = localStorage, now = Date.now()): RecallDeck {
  if (!validDraft(draft) || draft.status !== 'completed') throw new Error('Complete every question first.');
  const missed = draft.questions.map((question, index) => ({question, index})).filter(
    ({question}) => question.userAnswer !== question.correctAnswer
  );
  if (!missed.length) throw new Error('There are no missed questions.');
  const decks = readRecallDecks(storage);
  const id = 'quiz-misses-' + draft.id;
  const existing = decks.find(deck => deck.id === id);
  if (existing) return existing; // Never overwrite a deck the learner has since edited.
  const date = new Date(now).toISOString();
  const deck: RecallDeck = {
    id, name: 'Review · ' + draft.topic,
    description: 'Missed questions from a completed AI-generated quiz. Check answers against your notes.',
    createdAt: date,
    cards: missed.map(({question, index}) => ({
      id: id + '-' + index, deckId: id, front: question.question,
      back: question.options[question.correctAnswer] + (question.explanation ? '\n\n' + question.explanation : ''),
      sourceName: draft.sourceName || undefined, nextReview: date,
      interval: 0, ease: 2.5, reviews: 0, reviewDates: []
    }))
  };
  storage.setItem(RECALL_DECKS_KEY, JSON.stringify([...decks, deck]));
  return deck;
}

export interface QuizHistoryEntry {
  id: string;
  topic: string;
  difficulty: string;
  score: number;
  totalQuestions: number;
  timestamp: number;
  timeTaken?: number;
  correctAnswers?: number;
  sourceName?: string;
}
export function readQuizHistory(storage: StudyStorage = localStorage): QuizHistoryEntry[] {
  const entries = readArray<QuizHistoryEntry>(QUIZ_HISTORY_KEY, storage);
  if (entries.some(entry => !entry || typeof entry.id !== 'string' || typeof entry.topic !== 'string' ||
      typeof entry.score !== 'number' || !Number.isFinite(entry.score) || entry.score < 0 || entry.score > 100 ||
      !Number.isInteger(entry.totalQuestions) || entry.totalQuestions < 1 ||
      !Number.isFinite(entry.timestamp) || entry.timestamp <= 0 || !Number.isFinite(new Date(entry.timestamp).getTime()))) {
    throw new Error('Quiz history contains unreadable entries.');
  }
  return entries;
}
export function correctCount(entry: QuizHistoryEntry): number {
  return Number.isInteger(entry.correctAnswers) && entry.correctAnswers! >= 0 && entry.correctAnswers! <= entry.totalQuestions
    ? entry.correctAnswers! : Math.round(entry.score / 100 * entry.totalQuestions);
}
export function localDay(value: string | number | Date): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return date.getFullYear() + '-' + pad(date.getMonth()+1) + '-' + pad(date.getDate());
}
