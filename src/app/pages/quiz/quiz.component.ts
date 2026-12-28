import { Component, HostListener, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { StudySourceComponent } from '../../components/study-source/study-source.component';
import { LibraryFile, sourceContext } from '../../services/library-source';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

import {
  QuizDraft, DraftRead, StudyQuizQuestion as QuizQuestion, validQuestions,
  readQuizDraft, writeQuizDraft, clearQuizDraft, appendQuizResult, saveMissedQuestions
} from '../../services/study-continuity';

@Component({
  selector: 'app-quiz',
  standalone: true,
  imports: [CommonModule, FormsModule, StudySourceComponent, RouterLink],
  template: `
    <div class="page">
      <!-- Header -->
      <div class="header">
        <h1><i class="fa-solid fa-file-lines"></i> Quiz Center</h1>
        <p>Test your knowledge with AI-generated quizzes</p>
      </div>

      @if (saveNotice) { <p class="continuity-notice" role="alert">{{ saveNotice }}</p> }

      <!-- Setup Phase -->
      @if (!quizStarted && !showResults) {
        <div class="content">
          <div class="setup-card">
            <h2>Create Your Quiz</h2>
            <p class="setup-subtitle">Generate custom quizzes on any topic</p>
            @if (pendingDraft.kind === 'ready') {
              <div class="resume-panel" role="status">
                <div><strong>{{ pendingDraft.draft.topic }}</strong>
                  <p>{{ pendingDraft.draft.status === 'completed' ? 'Saved quiz results' : 'Saved question ' + (pendingDraft.draft.currentIndex + 1) + ' of ' + pendingDraft.draft.questions.length }}</p>
                  <small>Resume or explicitly discard this attempt before generating a new one.</small>
                </div>
                <div class="resume-actions">
                  <button class="action-btn primary" (click)="resumeSavedQuiz()">{{ pendingDraft.draft.status === 'completed' ? 'View saved results' : 'Resume saved quiz' }}</button>
                  <button class="action-btn secondary" (click)="discardSaved(true)">Discard saved quiz</button>
                </div>
              </div>
            } @else if (pendingDraft.kind === 'invalid') {
              <div class="resume-panel" role="alert">
                <p>A saved quiz is unreadable or from another version. It has not been overwritten.</p>
                <button class="action-btn secondary" (click)="discardSaved(true)">Discard unreadable quiz</button>
              </div>
            }

            <app-study-source [initialSourceId]="initialSourceId" [disabled]="isGenerating" (sourceChange)="onSourceChange($event)" />
            <div class="form-group">
              <label for="topic">
                <i class="fa-solid fa-book"></i>
                Topic or Subject
              </label>
              <input
                id="topic"
                type="text"
                [(ngModel)]="topic" maxlength="200" [disabled]="isGenerating"
                placeholder="e.g., Photosynthesis, Calculus, World War II"
                class="input-field"
                (keyup.enter)="generateQuiz()"
              />
            </div>

            <div class="form-group">
              <label>
                <i class="fa-solid fa-sliders"></i>
                Difficulty Level
              </label>
              <div class="difficulty-options">
                @for (level of difficultyLevels; track level.value) {
                  <button
                    class="difficulty-btn"
                    [class.active]="difficulty === level.value" [attr.aria-pressed]="difficulty === level.value" [disabled]="isGenerating"
                    (click)="difficulty = level.value"
                  >
                    <i [class]="level.icon"></i>
                    <span>{{ level.label }}</span>
                  </button>
                }
              </div>
            </div>

            <div class="form-group">
              <label>
                <i class="fa-solid fa-hashtag"></i>
                Number of Questions
              </label>
              <div class="question-count">
                <button class="count-btn" (click)="decrementQuestions()" [disabled]="questionCount <= 3 || isGenerating" aria-label="Fewer questions">
                  <span aria-hidden="true">−</span>
                </button>
                <span class="count-display">{{ questionCount }}</span>
                <button class="count-btn" (click)="incrementQuestions()" [disabled]="questionCount >= 10 || isGenerating" aria-label="More questions">
                  <span aria-hidden="true">+</span>
                </button>
              </div>
            </div>

            <button
              class="generate-btn"
              (click)="generateQuiz()"
              [disabled]="!topic.trim() || isGenerating || hasPendingDraft"
            >
              @if (isGenerating) {
                <span class="spinner"></span>
                <span>Generating Quiz...</span>
              } @else {
                <i class="fa-solid fa-wand-magic-sparkles"></i>
                <span>Generate Quiz</span>
              }
            </button>

            @if (errorMessage) {
              <div class="error-message" role="alert">
                <i class="fa-solid fa-circle-exclamation"></i>
                {{ errorMessage }}
              </div>
            }
          </div>
        </div>
      }

      <!-- Quiz Phase -->
      @if (quizStarted && !showResults && questions.length > 0) {
        <div class="quiz-container">
          @if (activeSourceName) { <p class="source-caption">Source supplied: {{ activeSourceName }} · AI-generated questions; verify against your notes.</p> }
          <div class="session-tools">
            <small>{{ saveNotice ? 'Progress not fully saved' : 'Progress saved on this device' }}</small>
            <button class="action-btn secondary" (click)="saveAndExit()">Save &amp; exit</button>
            <button class="action-btn secondary" (click)="discardSaved(false)">Discard attempt</button>
          </div>
          <div class="quiz-progress">
            <div class="progress-bar">
              <div class="progress-fill" [style.width.%]="(currentQuestionIndex / questions.length) * 100"></div>
            </div>
            <div class="progress-text">
              Question {{ currentQuestionIndex + 1 }} of {{ questions.length }}
            </div>
          </div>

          <div class="question-card">
            <h3 class="question-text">{{ currentQuestion.question }}</h3>

            <div class="options-list">
              @for (option of currentQuestion.options; track $index) {
                <button
                  class="option-btn"
                  [class.selected]="currentQuestion.userAnswer === $index"
                  (click)="selectAnswer($index)"
                  [disabled]="currentQuestion.userAnswer !== undefined"
                >
                  <span class="option-letter">{{ getOptionLetter($index) }}</span>
                  <span class="option-text">{{ option }}</span>
                  @if (currentQuestion.userAnswer !== undefined) {
                    @if ($index === currentQuestion.correctAnswer) {
                      <i class="fa-solid fa-circle-check correct-icon"></i>
                    } @else if ($index === currentQuestion.userAnswer) {
                      <i class="fa-solid fa-circle-xmark incorrect-icon"></i>
                    }
                  }
                </button>
              }
            </div>

            @if (currentQuestion.userAnswer !== undefined) {
              <div class="explanation-box">
                <h4><i class="fa-solid fa-lightbulb"></i> Explanation</h4>
                <p>{{ currentQuestion.explanation }}</p>
              </div>

              <div class="navigation-buttons">
                @if (currentQuestionIndex < questions.length - 1) {
                  <button class="nav-btn next-btn" (click)="nextQuestion()">
                    <span>Next Question</span>
                    <i class="fa-solid fa-arrow-right"></i>
                  </button>
                } @else {
                  <button class="nav-btn finish-btn" (click)="finishQuiz()">
                    <i class="fa-solid fa-flag-checkered"></i>
                    <span>Finish Quiz</span>
                  </button>
                }
              </div>
            }
          </div>
        </div>
      }

      <!-- Results Phase -->
      @if (showResults) {
        <div class="results-container">
          <div class="results-card">
            @if (!resultSaved) {
              <div class="resume-panel" role="status">
                <p>This result is not yet saved. Existing history has been preserved.</p>
                <button class="action-btn primary" (click)="saveResult()">Save result again</button>
              </div>
            }
            <div class="results-header">
              <div class="score-circle" [class.perfect]="scorePercentage === 100">
                <div class="score-value">{{ scorePercentage }}%</div>
                <div class="score-label">Score</div>
              </div>
              <h2>{{ getScoreMessage() }}</h2>
              <p class="results-stats">
                You got {{ correctAnswers }} out of {{ questions.length }} questions correct
              </p>
            </div>

            <div class="results-breakdown">
              <h3>Question Breakdown</h3>
              @for (question of questions; track $index) {
                <div class="result-item" [class.correct]="question.userAnswer === question.correctAnswer">
                  <div class="result-number">
                    @if (question.userAnswer === question.correctAnswer) {
                      <i class="fa-solid fa-check"></i>
                    } @else {
                      <i class="fa-solid fa-xmark"></i>
                    }
                  </div>
                  <div class="result-content">
                    <p class="result-question">{{ question.question }}</p>
                    @if (question.userAnswer !== question.correctAnswer) {
                      <p class="result-answer">
                        <span class="wrong">Your answer: {{ getOptionLetter(question.userAnswer!) }}</span>
                        <span class="correct-ans">Correct: {{ getOptionLetter(question.correctAnswer) }}</span>
                      </p>
                    }
                  </div>
                </div>
              }
            </div>

            @if (resultSaved && missedCount > 0) {
              <div class="resume-panel">
                <div><strong>Turn mistakes into recall.</strong><p>{{ missedCount }} missed {{ missedCount === 1 ? 'question' : 'questions' }} can become a local review deck. Answers come from the quiz, not a new AI request.</p></div>
                @if (recallDeckId) { <a class="action-btn primary" routerLink="/flashcards" [queryParams]="{deck: recallDeckId}">Open review deck</a> }
                @else { <button class="action-btn primary" (click)="makeRecallDeck()">Save missed questions</button> }
                @if (recallNotice) { <p role="status">{{ recallNotice }}</p> }
              </div>
            }
            <div class="results-actions">
              <button class="action-btn secondary" (click)="retryQuiz()" [disabled]="!resultSaved">
                <i class="fa-solid fa-rotate-right"></i>
                <span>Try Again</span>
              </button>
              <button class="action-btn primary" (click)="newQuiz()" [disabled]="!resultSaved">
                <i class="fa-solid fa-plus"></i>
                <span>New Quiz</span>
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .page {
      padding: 2rem 4rem;
      max-width: 1400px;
      margin: 0 auto;
      animation: fadeInUp 0.6s ease-out;
    }

    @keyframes fadeInUp {
      from {
        opacity: 0;
        transform: translateY(20px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .header {
      text-align: center;
      padding: 4rem 3rem;
      background: #0A0A0A;
      border: 1px solid rgba(255, 255, 255, 0.06);
      border-radius: 24px;
      color: white;
      margin-bottom: 4rem;
    }

    .header h1 {
      font-size: 3rem;
      font-family: 'Lexend', sans-serif;
      font-weight: 700;
      margin: 0 0 0.75rem 0;
      letter-spacing: -0.03em;
      color: #FFFFFF;
    }

    .header h1 i {
      color: #D4AF37;
      margin-right: 0.5rem;
    }

    .header p {
      margin: 0;
      font-family: 'Instrument Sans', system-ui, -apple-system, sans-serif;
      color: rgba(255, 255, 255, 0.7);
      font-size: 1.25rem;
      letter-spacing: -0.011em;
    }

    .content {
      display: flex;
      justify-content: center;
    }

    /* Setup Card Styles */
    .setup-card {
      background: #0A0A0A;
      border: 1px solid rgba(255, 255, 255, 0.06);
      border-radius: 24px;
      padding: 3rem;
      max-width: 700px;
      width: 100%;
    }

    .setup-card h2 {
      font-size: 2rem;
      font-family: 'Lexend', sans-serif;
      font-weight: 700;
      margin-bottom: 0.5rem;
      color: #FFFFFF;
      letter-spacing: -0.03em;
    }

    .setup-subtitle {
      font-family: 'Instrument Sans', sans-serif;
      color: rgba(255, 255, 255, 0.6);
      margin-bottom: 2.5rem;
      font-size: 1.0625rem;
      letter-spacing: -0.011em;
    }

    .form-group {
      margin-bottom: 2rem;
    }

    .form-group label {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-family: 'Instrument Sans', sans-serif;
      font-weight: 600;
      font-size: 0.9375rem;
      color: rgba(255, 255, 255, 0.8);
      margin-bottom: 1rem;
      letter-spacing: -0.011em;
    }

    .form-group label i {
      color: #D4AF37;
    }

    .input-field {
      width: 100%;
      padding: 1rem 1.25rem;
      background: #121212;
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 12px;
      font-family: 'Instrument Sans', sans-serif;
      font-size: 1.0625rem;
      color: #FFFFFF;
      transition: all 280ms cubic-bezier(0.4, 0, 0.2, 1);
      letter-spacing: -0.011em;
    }

    .input-field:focus {
      outline: none;
      border-color: #D4AF37;
      background: #161616;
      box-shadow: 0 0 0 3px rgba(212, 175, 55, 0.12);
    }

    .input-field::placeholder {
      color: rgba(255, 255, 255, 0.3);
    }

    .difficulty-options {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 1rem;
    }

    .difficulty-btn {
      padding: 1rem;
      background: #121212;
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 12px;
      font-family: 'Instrument Sans', sans-serif;
      font-weight: 600;
      color: rgba(255, 255, 255, 0.7);
      cursor: pointer;
      transition: all 280ms cubic-bezier(0.4, 0, 0.2, 1);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.5rem;
      letter-spacing: -0.011em;
    }

    .difficulty-btn i {
      font-size: 1.5rem;
    }

    .difficulty-btn:hover {
      border-color: rgba(212, 175, 55, 0.3);
      background: #161616;
    }

    .difficulty-btn.active {
      background: rgba(212, 175, 55, 0.12);
      border-color: #D4AF37;
      color: #D4AF37;
    }

    .question-count {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 2rem;
    }

    .count-btn {
      width: 48px;
      height: 48px;
      background: #121212;
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 50%;
      color: #D4AF37;
      font-size: 1.125rem;
      cursor: pointer;
      transition: all 280ms cubic-bezier(0.4, 0, 0.2, 1);
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .count-btn:hover:not(:disabled) {
      background: rgba(212, 175, 55, 0.12);
      border-color: #D4AF37;
    }

    .count-btn:disabled {
      opacity: 0.3;
      cursor: not-allowed;
    }

    .count-display {
      font-size: 2rem;
      font-family: 'Lexend', sans-serif;
      font-weight: 700;
      color: #FFFFFF;
      min-width: 60px;
      text-align: center;
      letter-spacing: -0.02em;
    }

    .generate-btn {
      width: 100%;
      padding: 1.125rem 2rem;
      background: linear-gradient(135deg, #D4AF37 0%, #FFD700 100%);
      color: #000000;
      border: none;
      border-radius: 12px;
      font-family: 'Instrument Sans', sans-serif;
      font-size: 1.0625rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 280ms cubic-bezier(0.4, 0, 0.2, 1);
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.75rem;
      letter-spacing: -0.011em;
    }

    .generate-btn:hover:not(:disabled) {
      transform: translateY(-2px);
      box-shadow: 0 8px 24px rgba(212, 175, 55, 0.4);
    }

    .generate-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .spinner {
      width: 16px;
      height: 16px;
      border: 2px solid rgba(0, 0, 0, 0.2);
      border-top-color: #000000;
      border-radius: 50%;
      animation: spin 0.6s linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .error-message {
      margin-top: 1.5rem;
      padding: 1rem 1.25rem;
      background: rgba(239, 68, 68, 0.1);
      border: 1px solid rgba(239, 68, 68, 0.3);
      border-radius: 12px;
      color: #EF4444;
      font-family: 'Instrument Sans', sans-serif;
      font-size: 0.9375rem;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      letter-spacing: -0.011em;
    }

    /* Quiz Container Styles */
    .quiz-container {
      max-width: 900px;
      margin: 0 auto;
    }

    .quiz-progress {
      margin-bottom: 2rem;
    }

    .progress-bar {
      height: 8px;
      background: #121212;
      border-radius: 8px;
      overflow: hidden;
      margin-bottom: 0.75rem;
    }

    .progress-fill {
      height: 100%;
      background: linear-gradient(90deg, #D4AF37 0%, #FFD700 100%);
      transition: width 0.3s ease;
    }

    .progress-text {
      text-align: center;
      font-family: 'Instrument Sans', sans-serif;
      color: rgba(255, 255, 255, 0.7);
      font-size: 0.9375rem;
      letter-spacing: -0.011em;
    }

    .question-card {
      background: #0A0A0A;
      border: 1px solid rgba(255, 255, 255, 0.06);
      border-radius: 24px;
      padding: 3rem;
    }

    .question-text {
      font-family: 'Lexend', sans-serif;
      font-size: 1.5rem;
      font-weight: 600;
      color: #FFFFFF;
      margin-bottom: 2.5rem;
      line-height: 1.4;
      letter-spacing: -0.02em;
    }

    .options-list {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      margin-bottom: 2rem;
    }

    .option-btn {
      padding: 1.25rem 1.5rem;
      background: #121212;
      border: 2px solid rgba(255, 255, 255, 0.08);
      border-radius: 16px;
      text-align: left;
      cursor: pointer;
      transition: all 280ms cubic-bezier(0.4, 0, 0.2, 1);
      display: flex;
      align-items: center;
      gap: 1rem;
      position: relative;
    }

    .option-btn:hover:not(:disabled) {
      border-color: rgba(212, 175, 55, 0.3);
      background: #161616;
    }

    .option-btn.selected {
      border-color: #D4AF37;
      background: rgba(212, 175, 55, 0.08);
    }

    .option-btn:disabled {
      cursor: default;
    }

    .option-letter {
      width: 40px;
      height: 40px;
      background: #1A1A1A;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: 'Lexend', sans-serif;
      font-weight: 700;
      color: #D4AF37;
      font-size: 1.125rem;
      flex-shrink: 0;
    }

    .option-text {
      flex: 1;
      font-family: 'Instrument Sans', sans-serif;
      font-size: 1.0625rem;
      color: #FFFFFF;
      letter-spacing: -0.011em;
    }

    .correct-icon {
      color: #10B981;
      font-size: 1.5rem;
      margin-left: auto;
    }

    .incorrect-icon {
      color: #EF4444;
      font-size: 1.5rem;
      margin-left: auto;
    }

    .explanation-box {
      background: rgba(212, 175, 55, 0.08);
      border: 1px solid rgba(212, 175, 55, 0.2);
      border-radius: 16px;
      padding: 1.5rem;
      margin-bottom: 2rem;
    }

    .explanation-box h4 {
      font-family: 'Lexend', sans-serif;
      font-size: 1.125rem;
      font-weight: 600;
      color: #D4AF37;
      margin-bottom: 0.75rem;
      display: flex;
      align-items: center;
      gap: 0.5rem;
      letter-spacing: -0.02em;
    }

    .explanation-box p {
      font-family: 'Instrument Sans', sans-serif;
      color: rgba(255, 255, 255, 0.8);
      line-height: 1.6;
      margin: 0;
      letter-spacing: -0.011em;
    }

    .navigation-buttons {
      display: flex;
      justify-content: flex-end;
    }

    .nav-btn {
      padding: 1rem 2rem;
      border: none;
      border-radius: 12px;
      font-family: 'Instrument Sans', sans-serif;
      font-size: 1rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 280ms cubic-bezier(0.4, 0, 0.2, 1);
      display: flex;
      align-items: center;
      gap: 0.75rem;
      letter-spacing: -0.011em;
    }

    .next-btn {
      background: linear-gradient(135deg, #D4AF37 0%, #FFD700 100%);
      color: #000000;
    }

    .next-btn:hover {
      transform: translateY(-2px);
      box-shadow: 0 8px 24px rgba(212, 175, 55, 0.4);
    }

    .finish-btn {
      background: linear-gradient(135deg, #10B981 0%, #059669 100%);
      color: #FFFFFF;
    }

    .finish-btn:hover {
      transform: translateY(-2px);
      box-shadow: 0 8px 24px rgba(16, 185, 129, 0.4);
    }

    /* Results Styles */
    .results-container {
      max-width: 900px;
      margin: 0 auto;
    }

    .results-card {
      background: #0A0A0A;
      border: 1px solid rgba(255, 255, 255, 0.06);
      border-radius: 24px;
      padding: 3rem;
    }

    .results-header {
      text-align: center;
      margin-bottom: 3rem;
    }

    .score-circle {
      width: 160px;
      height: 160px;
      margin: 0 auto 2rem;
      background: linear-gradient(135deg, rgba(212, 175, 55, 0.2) 0%, rgba(255, 215, 0, 0.2) 100%);
      border: 3px solid #D4AF37;
      border-radius: 50%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
    }

    .score-circle.perfect {
      background: linear-gradient(135deg, rgba(16, 185, 129, 0.2) 0%, rgba(5, 150, 105, 0.2) 100%);
      border-color: #10B981;
    }

    .score-value {
      font-family: 'Lexend', sans-serif;
      font-size: 3rem;
      font-weight: 700;
      color: #D4AF37;
      line-height: 1;
      letter-spacing: -0.03em;
    }

    .score-circle.perfect .score-value {
      color: #10B981;
    }

    .score-label {
      font-family: 'Instrument Sans', sans-serif;
      font-size: 1rem;
      color: rgba(255, 255, 255, 0.6);
      margin-top: 0.5rem;
      letter-spacing: -0.011em;
    }

    .results-header h2 {
      font-family: 'Lexend', sans-serif;
      font-size: 2.25rem;
      font-weight: 700;
      color: #FFFFFF;
      margin-bottom: 0.75rem;
      letter-spacing: -0.03em;
    }

    .results-stats {
      font-family: 'Instrument Sans', sans-serif;
      font-size: 1.125rem;
      color: rgba(255, 255, 255, 0.7);
      letter-spacing: -0.011em;
    }

    .results-breakdown {
      margin-bottom: 2.5rem;
    }

    .results-breakdown h3 {
      font-family: 'Lexend', sans-serif;
      font-size: 1.5rem;
      font-weight: 600;
      color: #FFFFFF;
      margin-bottom: 1.5rem;
      letter-spacing: -0.02em;
    }

    .result-item {
      display: flex;
      gap: 1rem;
      padding: 1.25rem;
      background: #121212;
      border: 1px solid rgba(239, 68, 68, 0.3);
      border-radius: 12px;
      margin-bottom: 1rem;
    }

    .result-item.correct {
      border-color: rgba(16, 185, 129, 0.3);
      background: rgba(16, 185, 129, 0.05);
    }

    .result-number {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: rgba(239, 68, 68, 0.2);
      color: #EF4444;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.125rem;
      flex-shrink: 0;
    }

    .result-item.correct .result-number {
      background: rgba(16, 185, 129, 0.2);
      color: #10B981;
    }

    .result-content {
      flex: 1;
    }

    .result-question {
      font-family: 'Instrument Sans', sans-serif;
      font-size: 1rem;
      color: #FFFFFF;
      margin-bottom: 0.5rem;
      letter-spacing: -0.011em;
    }

    .result-answer {
      font-family: 'Instrument Sans', sans-serif;
      font-size: 0.9375rem;
      display: flex;
      gap: 1rem;
      letter-spacing: -0.011em;
    }

    .wrong {
      color: #EF4444;
    }

    .correct-ans {
      color: #10B981;
    }

    .results-actions {
      display: flex;
      gap: 1rem;
      justify-content: center;
    }

    .action-btn {
      padding: 1rem 2rem;
      border: none;
      border-radius: 12px;
      font-family: 'Instrument Sans', sans-serif;
      font-size: 1rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 280ms cubic-bezier(0.4, 0, 0.2, 1);
      display: flex;
      align-items: center;
      gap: 0.75rem;
      letter-spacing: -0.011em;
    }

    .action-btn.primary {
      background: linear-gradient(135deg, #D4AF37 0%, #FFD700 100%);
      color: #000000;
    }

    .action-btn.primary:hover {
      transform: translateY(-2px);
      box-shadow: 0 8px 24px rgba(212, 175, 55, 0.4);
    }

    .action-btn.secondary {
      background: #121212;
      border: 1px solid rgba(255, 255, 255, 0.12);
      color: #FFFFFF;
    }

    .action-btn.secondary:hover {
      background: #161616;
      border-color: rgba(212, 175, 55, 0.3);
    }

    @media (max-width: 768px) {
      .page {
        padding: 1.5rem;
      }

      .header {
        padding: 3rem 2rem;
      }

      .header h1 {
        font-size: 2.25rem;
      }

      .setup-card,
      .question-card,
      .results-card {
        padding: 2rem 1.5rem;
      }

      .difficulty-options {
        grid-template-columns: 1fr;
      }

      .question-text {
        font-size: 1.25rem;
      }

      .results-actions {
        flex-direction: column;
      }

      .action-btn {
        width: 100%;
        justify-content: center;
      }
    }
    .page { padding:1rem clamp(.85rem,3vw,2.2rem); }
    .header { padding:1rem 1.3rem; margin-bottom:1rem; text-align:left; }
    .header h1 { font-size:clamp(1.65rem,3vw,2.3rem); margin:0 0 .3rem; }
    .header p { font-size:.9rem; }
    .setup-card { padding:1.2rem; margin-top:0; }
    .setup-card h2 { margin:.1rem 0 .25rem; font-size:1.5rem; }
    .setup-subtitle { margin-bottom:.9rem; }
    .form-group { margin-bottom:.65rem; }
    .form-group label { margin-bottom:.35rem; font-size:.85rem; }
    .input-field { padding:.55rem .8rem; font-size:.95rem; min-height:42px; }
    .difficulty-options { grid-template-columns:repeat(3,minmax(0,1fr)); gap:.5rem; }
    .difficulty-btn { padding:.65rem .4rem; min-height:44px; flex-direction:row; justify-content:center; }
    .difficulty-btn i { font-size:1rem; }
    .count-display { font-size:1.3rem; min-width:38px; }
    .count-btn { width:42px; height:42px; }
    .generate-btn { padding:.65rem 1rem; }
    app-study-source { display:block; margin-bottom:.65rem; }
    .source-caption { font-size:.85rem; color:var(--text-secondary); margin-bottom:.65rem; }
    @media(max-width:600px) { .setup-card { padding:.85rem; } .difficulty-options { gap:.4rem; } }
    .results-card { padding:clamp(.85rem,2vw,1.5rem); }
    .results-header { margin-bottom:1rem; }
    .score-circle { width:100px; height:100px; margin-bottom:.6rem; }
    .score-value { font-size:2rem; }
    .results-header h2 { font-size:clamp(1.3rem,3vw,1.8rem); }
    .results-breakdown { margin-bottom:1rem; }
    .results-breakdown h3 { margin-bottom:.7rem; }
    .result-item { padding:.8rem; margin-bottom:.5rem; }
    .result-answer { flex-wrap:wrap; gap:.3rem .7rem; }
    .continuity-notice { padding:.65rem .9rem; margin:.5rem 0; border-left:3px solid var(--signal); background:#1c1910; color:var(--paper); font-size:.87rem; }
    .resume-panel { display:grid; gap:.65rem; padding:.8rem; border:1px solid var(--signal); background:#19160e; margin:0 0 1rem; }
    .resume-panel strong { color:var(--signal); font-size:1rem; overflow-wrap:anywhere; }
    .resume-panel p,.resume-panel small { font-size:.85rem; color:var(--text-secondary); }
    .resume-actions,.session-tools { display:flex; flex-wrap:wrap; gap:.5rem; align-items:center; }
    .session-tools { margin:0 0 .75rem; }
    .session-tools small { color:var(--text-secondary); margin-right:auto; }
    .session-tools .action-btn,.resume-panel .action-btn { padding:.45rem .7rem; width:auto; min-height:42px; justify-content:center; }
    @media(max-width:600px) { .resume-actions { display:grid; grid-template-columns:1fr; } .session-tools small { flex:1 0 100%; } }
  `]
})
export class QuizComponent implements OnDestroy {
  // State
  topic = '';
  difficulty: 'easy' | 'medium' | 'hard' = 'medium';
  questionCount = 5;
  isGenerating = false;
  quizStarted = false;
  showResults = false;
  errorMessage = '';
  initialSourceId = '';
  source: LibraryFile | null = null;
  activeSourceName = '';
  pendingDraft: DraftRead = readQuizDraft();
  saveNotice = '';
  resultSaved = false;
  recallDeckId = '';
  recallNotice = '';
  private expectedRaw: string | null = 'raw' in this.pendingDraft ? this.pendingDraft.raw : null;
  private attemptId = '';
  private elapsedMs = 0;
  private segmentStart: number | null = null;
  private finishedAt?: number;

  // Quiz data
  questions: QuizQuestion[] = [];
  currentQuestionIndex = 0;

  // Difficulty levels
  difficultyLevels = [
    { value: 'easy' as const, label: 'Easy', icon: 'fa-solid fa-leaf' },
    { value: 'medium' as const, label: 'Medium', icon: 'fa-solid fa-fire' },
    { value: 'hard' as const, label: 'Hard', icon: 'fa-solid fa-bolt' }
  ];

  constructor(private http: HttpClient, route: ActivatedRoute, private router: Router) {
    this.initialSourceId = route.snapshot.queryParamMap.get('source') || '';
    if (this.pendingDraft.kind === 'unavailable') this.saveNotice = 'Local storage is unavailable; progress may not survive a reload.';
  }
  get hasPendingDraft(): boolean { return this.pendingDraft.kind === 'ready' || this.pendingDraft.kind === 'invalid'; }
  get missedCount(): number { return this.questions.filter(q => q.userAnswer !== q.correctAnswer).length; }

  private beginTimer(): void {
    if (!document.hidden && this.quizStarted && this.segmentStart === null) this.segmentStart = Date.now();
  }
  private checkpointTimer(): void {
    if (this.segmentStart !== null) {
      this.elapsedMs += Math.max(0, Date.now() - this.segmentStart);
      this.segmentStart = null;
    }
  }
  @HostListener('document:visibilitychange')
  onVisibilityChange(): void {
    if (!this.quizStarted) return;
    if (document.hidden) { this.checkpointTimer(); this.persistDraft(); } else this.beginTimer();
  }
  @HostListener('window:pagehide')
  onPageHide(): void { if (this.quizStarted) { this.checkpointTimer(); this.persistDraft(); } }
  ngOnDestroy(): void { this.onPageHide(); }

  private snapshot(): QuizDraft {
    return {
      version: 1, id: this.attemptId, topic: this.topic.trim(), difficulty: this.difficulty,
      sourceName: this.activeSourceName, questions: this.questions.map(q => ({...q, options: [...q.options]})),
      currentIndex: this.currentQuestionIndex, elapsedMs: this.elapsedMs,
      status: this.showResults ? 'completed' : 'active', finishedAt: this.finishedAt
    };
  }
  private persistDraft(): boolean {
    try {
      this.expectedRaw = writeQuizDraft(this.snapshot(), this.expectedRaw);
      this.saveNotice = '';
      return true;
    } catch (error) {
      this.saveNotice = 'Progress is not saved: ' + (error instanceof Error ? error.message : 'Local storage unavailable.');
      return false;
    }
  }
  private checkpoint(): void {
    this.checkpointTimer();
    this.persistDraft();
    this.beginTimer();
  }
  resumeSavedQuiz(): void {
    if (this.pendingDraft.kind !== 'ready') return;
    const draft = this.pendingDraft.draft;
    this.expectedRaw = this.pendingDraft.raw;
    this.pendingDraft = {kind: 'empty', raw: null};
    this.attemptId = draft.id; this.topic = draft.topic; this.difficulty = draft.difficulty;
    this.activeSourceName = draft.sourceName; this.questions = draft.questions;
    this.questionCount = draft.questions.length; this.currentQuestionIndex = draft.currentIndex;
    this.elapsedMs = draft.elapsedMs; this.finishedAt = draft.finishedAt;
    this.showResults = draft.status === 'completed'; this.quizStarted = !this.showResults;
    this.saveNotice = '';
    if (this.showResults) this.saveResult(); else this.beginTimer();
  }
  discardSaved(pending: boolean): void {
    if (!confirm(pending ? 'Discard this saved quiz? Your completed quiz history and recall decks are kept.' : 'Discard this attempt? Completed history and recall decks are kept.')) return;
    try {
      clearQuizDraft(this.expectedRaw);
      this.expectedRaw = null; this.pendingDraft = {kind: 'empty', raw: null};
      this.checkpointTimer(); this.quizStarted = false; this.showResults = false; this.questions = [];
      this.saveNotice = ''; this.resultSaved = false; this.recallDeckId = ''; this.recallNotice = '';
    } catch (error) { this.saveNotice = error instanceof Error ? error.message : 'Could not discard the saved quiz.'; }
  }
  saveAndExit(): void {
    this.checkpointTimer();
    if (this.persistDraft()) void this.router.navigateByUrl('/home');
    else this.beginTimer();
  }
  saveResult(): void {
    if (!this.showResults) return;
    if (!this.persistDraft()) { this.resultSaved = false; return; }
    try {
      appendQuizResult(this.snapshot());
      this.resultSaved = true;
      this.saveNotice = '';
    } catch (error) {
      this.resultSaved = false;
      this.saveNotice = error instanceof Error ? error.message : 'Could not save result; existing history was preserved.';
    }
  }
  makeRecallDeck(): void {
    if (!this.resultSaved || !this.missedCount) return;
    try {
      const deck = saveMissedQuestions(this.snapshot());
      this.recallDeckId = deck.id;
      this.recallNotice = 'Review deck available on this device.';
    } catch (error) { this.recallNotice = error instanceof Error ? error.message : 'Could not save recall deck.'; }
  }
  onSourceChange(source: LibraryFile | null): void {
    this.source = source;
    this.initialSourceId = source?.id || '';
    if (source && !this.topic.trim()) this.topic = source.name.replace(/\.[^.]+$/, '').slice(0, 200);
  }

  get currentQuestion(): QuizQuestion {
    return this.questions[this.currentQuestionIndex];
  }

  get correctAnswers(): number {
    return this.questions.filter(q => q.userAnswer === q.correctAnswer).length;
  }

  get scorePercentage(): number {
    return Math.round((this.correctAnswers / this.questions.length) * 100);
  }

  incrementQuestions(): void {
    if (this.questionCount < 10) this.questionCount++;
  }

  decrementQuestions(): void {
    if (this.questionCount > 3) this.questionCount--;
  }

  async generateQuiz(): Promise<void> {
    if (!this.topic.trim() || this.isGenerating || this.hasPendingDraft) return;

    this.isGenerating = true;
    this.errorMessage = '';

    try {
      const context = this.source ? sourceContext(this.source) : null;
      const response = await this.http.post<{ success: boolean; data?: { questions: QuizQuestion[]; sourceUsed?: boolean }; error?: string }>(
        `${environment.apiUrl}/api/quiz/generate`,
        {
          topic: this.topic,
          difficulty: this.difficulty,
          count: this.questionCount,
          ...(context ? { context: context.context } : {})
        }
      ).toPromise();

      if (context && response?.success && response.data?.sourceUsed !== true) {
        this.errorMessage = 'This quiz server does not support source-based generation yet. No quiz was started.';
      } else if (response?.success && validQuestions(response.data?.questions, this.questionCount)) {
        this.questions = response.data!.questions.map(q => ({...q, userAnswer: undefined}));
        this.activeSourceName = this.source?.name || '';
        this.attemptId = 'quiz-' + crypto.randomUUID();
        this.elapsedMs = 0; this.finishedAt = undefined; this.resultSaved = false;
        this.recallDeckId = ''; this.recallNotice = '';
        this.quizStarted = true; this.showResults = false;
        this.currentQuestionIndex = 0;
        this.persistDraft(); this.beginTimer();
      } else {
        this.errorMessage = response?.error || 'Failed to generate quiz. Please try again.';
      }
    } catch (error: any) {
      console.error('Quiz generation error:', error);
      this.errorMessage = error.error?.error || 'An error occurred while generating the quiz. Please try again.';
    } finally {
      this.isGenerating = false;
    }
  }

  selectAnswer(index: number): void {
    if (this.currentQuestion.userAnswer === undefined) {
      this.currentQuestion.userAnswer = index;
      this.checkpoint();
    }
  }

  nextQuestion(): void {
    if (this.currentQuestion.userAnswer !== undefined && this.currentQuestionIndex < this.questions.length - 1) {
      this.currentQuestionIndex++;
      this.checkpoint();
    }
  }

  finishQuiz(): void {
    if (!this.quizStarted || this.questions.some(q => q.userAnswer === undefined)) return;
    this.checkpointTimer();
    this.finishedAt = Date.now();
    this.showResults = true;
    this.quizStarted = false;
    this.saveResult();
  }

  retryQuiz(): void {
    if (!this.resultSaved) return;
    this.attemptId = 'quiz-' + crypto.randomUUID();
    this.elapsedMs = 0; this.finishedAt = undefined;
    this.questions.forEach(q => q.userAnswer = undefined);
    this.currentQuestionIndex = 0;
    this.showResults = false;
    this.quizStarted = true;
    this.resultSaved = false; this.recallDeckId = ''; this.recallNotice = '';
    this.persistDraft(); this.beginTimer();
  }

  newQuiz(): void {
    if (!this.resultSaved) return;
    try { clearQuizDraft(this.expectedRaw); }
    catch (error) { this.saveNotice = error instanceof Error ? error.message : 'Could not clear saved attempt.'; return; }
    this.expectedRaw = null; this.pendingDraft = {kind: 'empty', raw: null};
    this.questions = []; this.currentQuestionIndex = 0;
    this.showResults = false; this.quizStarted = false;
    this.topic = ''; this.activeSourceName = ''; this.errorMessage = ''; this.saveNotice = '';
    this.resultSaved = false; this.recallDeckId = ''; this.recallNotice = '';
  }

  getOptionLetter(index: number): string {
    return String.fromCharCode(65 + index); // A, B, C, D
  }

  getScoreMessage(): string {
    const percentage = this.scorePercentage;
    if (percentage === 100) return 'Perfect Score! Outstanding!';
    if (percentage >= 80) return 'Excellent Work!';
    if (percentage >= 60) return 'Good Job!';
    if (percentage >= 40) return 'Keep Practicing!';
    return 'Need More Study';
  }
}
