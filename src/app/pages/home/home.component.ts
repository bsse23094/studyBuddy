import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { StorageService } from '../../services/storage.service';
import { readQuizDraft, readQuizHistory, correctCount, readRecallDecks, dueCards, QuizDraft } from '../../services/study-continuity';
import { readFocus, remainingFocus, FocusDraft } from '../../services/focus-continuity';
import { readLibrary } from '../../services/library-source';
import { WelcomeDialogComponent } from '../../components/welcome-dialog/welcome-dialog.component';

interface DashboardProgress {
  totalQuestions: number;
  correctAnswers: number;
  activeMinutes: number;
  topicMastery: Record<string, number>;
}

interface FocusSessionRecord {
  startTime?: string;
  duration?: number;
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterLink, WelcomeDialogComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css'
})
export class HomeComponent implements OnInit {
  readonly Object = Object;
  progress: DashboardProgress = { totalQuestions: 0, correctAnswers: 0, activeMinutes: 0, topicMastery: {} };
  recentConversations: any[] = [];
  localDueCount: number | null = 0;
  unfinishedQuiz: QuizDraft | null = null;
  savedFocus: FocusDraft | null = null;
  storageWarning = false;
  hasDocuments = false;
  documentCount = 0;
  showWelcomeDialog = false;
  userName = '';
  todayMinutes = 0;
  dailyGoal = 60;
  studyStreak = 0;
  totalFocusSessions = 0;

  constructor(
    private storage: StorageService
  ) {}

  async ngOnInit(): Promise<void> {
    const savedName = localStorage.getItem('studybuddy_user_name');
    this.userName = savedName?.trim() || '';
    this.showWelcomeDialog = !this.userName;

    const focus=readFocus();
    this.savedFocus=focus.kind==='ready'?focus.draft:null;
    if(focus.kind==='invalid')this.storageWarning=true;
    const draft = readQuizDraft();
    this.unfinishedQuiz = draft.kind === 'ready' && draft.draft.status === 'active' ? draft.draft : null;
    try { this.localDueCount = readRecallDecks().reduce((sum, deck) => sum + dueCards(deck).length, 0); }
    catch { this.localDueCount = null; this.storageWarning = true; }
    this.loadProgressFromStorage();
    this.loadFocusSummary();

    await this.storage.init();
    this.recentConversations = (await this.storage.getAllConversations())
      .sort((a: any, b: any) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime());
    const docs = await this.storage.getAllDocuments();
    this.documentCount = new Set([...docs.map(doc => doc.id), ...readLibrary().map(doc => doc.id)]).size;
    this.hasDocuments = this.documentCount > 0;
  }

  get greeting(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  }

  get goalProgress(): number {
    return Math.min(100, Math.round((this.todayMinutes / Math.max(this.dailyGoal, 1)) * 100));
  }

  get focusRemaining(): number {
    return Math.max(0, this.dailyGoal - this.todayMinutes);
  }

  get recommendedAction(): { eyebrow: string; title: string; copy: string; route: string; cta: string; icon: string; queryParams?: Record<string, string> } {
    if (this.savedFocus) {
      const ended=this.savedFocus.status==='completed'||remainingFocus(this.savedFocus)===0;
      return {eyebrow:ended?'Review':'Continue',title:ended?'Review your focus block':'Return to '+this.savedFocus.topic,
        copy:ended?'Timer elapsed. Confirm the study block before recording time.':this.savedFocus.status==='paused'?'Your timer is paused, ready to resume.':'Your running timer is saved in this browser.',
        route:'/focus',cta:ended?'Review focus session':'Open focus timer',icon:'fa-bullseye'};
    }
    if (this.unfinishedQuiz) {
      return { eyebrow: 'Continue', title: 'Resume ' + this.unfinishedQuiz.topic,
        copy: 'Question ' + (this.unfinishedQuiz.currentIndex + 1) + ' of ' + this.unfinishedQuiz.questions.length + ' is saved locally.',
        route: '/quiz', cta: 'Resume saved quiz', icon: 'fa-brain' };
    }
    if ((this.localDueCount || 0) > 0) {
      return { eyebrow: 'Due now', title: 'Review ' + this.localDueCount + ' flashcard' + (this.localDueCount === 1 ? '' : 's'),
        copy: 'Review the cards whose scheduled date has arrived, across your decks.',
        route: '/flashcards', queryParams: {due: '1'}, cta: 'Start due review', icon: 'fa-layer-group' };
    }
    if (!this.hasDocuments) {
      return {
        eyebrow: 'Start here', title: 'Build your source library',
        copy: 'Add text notes to use as AI study material, or keep PDFs for reference.',
        route: '/documents', cta: 'Add study material', icon: 'fa-folder-plus'
      };
    }
    return {
      eyebrow: 'Recommended', title: 'Run a focused study block',
      copy: `${this.focusRemaining || 25} focused minutes will move today’s plan forward. Pick one concrete outcome before you begin.`,
      route: '/focus', cta: 'Start focus session', icon: 'fa-bullseye'
    };
  }

  onNameSubmitted(name: string): void {
    if (!name.trim()) return;
    this.userName = name.trim();
    localStorage.setItem('studybuddy_user_name', this.userName);
    this.showWelcomeDialog = false;
  }

  getAccuracy(): number {
    if (!this.progress.totalQuestions) return 0;
    return Math.round((this.progress.correctAnswers / this.progress.totalQuestions) * 100);
  }

  formatDate(dateStr: string): string {
    const date = new Date(dateStr);
    const diffMs = Date.now() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  private loadProgressFromStorage(): void {
    let quizHistory: ReturnType<typeof readQuizHistory> = [];
    try { quizHistory = readQuizHistory(); } catch { this.storageWarning = true; }
    let totalQuestions = 0;
    let correctAnswers = 0;
    let activeMinutes = 0;
    const topicMastery: Record<string, number> = {};

    quizHistory.forEach(quiz => {
      const count = Number(quiz.totalQuestions) || 0;
      totalQuestions += count;
      correctAnswers += correctCount(quiz);
      activeMinutes += Number(quiz.timeTaken) || 0;
      if (quiz.topic) topicMastery[quiz.topic] = (topicMastery[quiz.topic] || 0) + 1;
    });

    this.progress = { totalQuestions, correctAnswers, activeMinutes, topicMastery };
  }

  private loadFocusSummary(): void {
    const sessions = this.safeParse<FocusSessionRecord[]>('focusSessions', []).filter(session => session && Number.isFinite(Number(session.duration)));
    this.totalFocusSessions = sessions.length;
    const today = new Date().toDateString();
    this.todayMinutes = sessions
      .filter(session => session.startTime && new Date(session.startTime).toDateString() === today)
      .reduce((sum, session) => sum + (Number(session.duration) || 0), 0);

    const settings = this.safeParse<any>('studybuddy_settings', {});
    this.dailyGoal = Number(settings.dailyGoal) || 60;
    this.studyStreak = this.calculateStreak(sessions);
  }

  private calculateStreak(sessions: FocusSessionRecord[]): number {
    const studiedDays = new Set(sessions.filter(s => s.startTime).map(s => new Date(s.startTime!).toDateString()));
    let cursor = new Date();
    if (!studiedDays.has(cursor.toDateString())) cursor.setDate(cursor.getDate() - 1);
    let streak = 0;
    while (studiedDays.has(cursor.toDateString())) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }

  private safeParse<T>(key: string, fallback: T): T {
    try {
      const value = localStorage.getItem(key);
      const parsed = value ? JSON.parse(value) as T : fallback;
      return Array.isArray(fallback) && !Array.isArray(parsed) ? fallback : parsed;
    } catch {
      return fallback;
    }
  }
}
