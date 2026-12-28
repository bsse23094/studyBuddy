import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-privacy',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="privacy-container">
      <div class="header-section">
        <div class="icon-wrapper">
          <i class="fa-solid fa-shield-halved"></i>
        </div>
        <h1>Privacy Policy</h1>
        <p class="last-updated">Data handling for the current preview</p>
      </div>

      <div class="content-section">
        <div class="intro">
          <p>StudyBuddy uses browser-local storage for study materials and progress, with optional online AI features. This notice describes the current app's data handling. Do not submit confidential or sensitive information to its AI tools.</p>
        </div>

        <section class="policy-section">
          <h2><i class="fa-solid fa-database"></i> Stored in Your Browser</h2>
          <div class="policy-content">
            <ul>
              <li>Display name, preferences, study materials, chat history, quiz checkpoints and results, recall decks, focus timers, routines and progress are stored in browser-local storage or IndexedDB.</li>
              <li>No account sign-in or cross-device synchronization is implemented in this version. Local records are not application-level encrypted or automatically backed up.</li>
              <li>PDF and image files can be kept for reference. The source-aware AI picker currently accepts readable text notes, not PDF or image extraction.</li>
            </ul>
          </div>
        </section>

        <section class="policy-section">
          <h2><i class="fa-solid fa-share-nodes"></i> Online AI and External Requests</h2>
          <div class="policy-content">
            <p>When you request an AI response or generation, the relevant prompt, conversation history or generation inputs are sent over HTTPS to StudyBuddy's Cloudflare Worker, which forwards model inputs to Google's Gemini API. If you select a text note, up to 12,000 characters of its excerpt are included in that request.</p>
            <p>Local review, quiz resume, focus timing and progress viewing do not require an AI request. Hosting and external font/icon providers may receive ordinary network metadata. The Worker and model provider may process request data according to their service terms and policies. This project does not establish or independently verify their retention or training treatment.</p>
            <div class="warning-box">
              <i class="fa-solid fa-triangle-exclamation"></i>
              <p>Use only study content you have permission to share. Avoid personal details, credentials, private course records and confidential documents in AI requests. AI output can be inaccurate.</p>
            </div>
          </div>
        </section>

        <section class="policy-section">
          <h2><i class="fa-solid fa-lock"></i> Your Choices and Local Data</h2>
          <div class="policy-content">
            <ul>
              <li>Choose a general topic instead of attaching a source note. Avoid submitting online AI requests if you want to keep study inputs local.</li>
              <li>Settings provides a partial JSON export and local storage controls. The export does not include every stored record or constitute a complete backup.</li>
              <li>Browser site-data controls can remove localStorage and IndexedDB for this site's origin. This deletes locally saved work; preserve anything you need first. It does not remove records already processed by external providers.</li>
              <li>Use a trusted browser profile and device. HTTPS protects data in transit, but does not prevent the Worker or AI provider from processing submitted content.</li>
            </ul>
          </div>
        </section>

        <section class="policy-section">
          <h2><i class="fa-solid fa-envelope"></i> Contact Us</h2>
          <div class="policy-content">
            <p>If you have questions or concerns about this Privacy Policy, please contact us:</p>
            <div class="contact-info">
              <div class="contact-item">
                <i class="fa-solid fa-envelope"></i>
                <div>
                  <strong>Email</strong>
                  <a href="mailto:ahmedayyan555@gmail.com">ahmedayyan555&#64;gmail.com</a>
                </div>
              </div>
              <div class="contact-item">
                <i class="fa-brands fa-github"></i>
                <div>
                  <strong>GitHub</strong>
                  <a href="https://github.com/bsse23094/studyBuddy" target="_blank">github.com/bsse23094/studyBuddy</a>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div class="back-to-top">
          <a routerLink="/home" class="btn-primary">
            <i class="fa-solid fa-home"></i> Back to Home
          </a>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .privacy-container {
      min-height: 100vh;
      background: linear-gradient(135deg, #0A0A0A 0%, #1a1a1a 100%);
      padding: 2rem;
      font-family: 'Instrument Sans', sans-serif;
    }

    .header-section {
      text-align: center;
      padding: 3rem 0;
      max-width: 800px;
      margin: 0 auto;
    }

    .icon-wrapper {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 80px;
      height: 80px;
      background: linear-gradient(135deg, #D4AF37 0%, #F4D03F 100%);
      border-radius: 20px;
      margin-bottom: 1.5rem;
      box-shadow: 0 10px 30px rgba(212, 175, 55, 0.3);
    }

    .icon-wrapper i {
      font-size: 2.5rem;
      color: #0A0A0A;
    }

    h1 {
      font-family: 'Lexend', sans-serif;
      font-size: 3rem;
      font-weight: 700;
      color: #FFFFFF;
      margin: 0 0 1rem 0;
      letter-spacing: -0.02em;
    }

    .last-updated {
      color: rgba(255, 255, 255, 0.5);
      font-size: 0.9375rem;
      margin: 0;
    }

    .content-section {
      max-width: 900px;
      margin: 0 auto;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(212, 175, 55, 0.2);
      border-radius: 16px;
      padding: 3rem;
      backdrop-filter: blur(10px);
    }

    .intro {
      margin-bottom: 3rem;
      padding: 1.5rem;
      background: rgba(212, 175, 55, 0.1);
      border-left: 4px solid #D4AF37;
      border-radius: 8px;
    }

    .intro p {
      color: rgba(255, 255, 255, 0.9);
      line-height: 1.7;
      margin: 0;
      font-size: 1.0625rem;
    }

    .policy-section {
      margin-bottom: 3rem;
      padding-bottom: 2rem;
      border-bottom: 1px solid rgba(212, 175, 55, 0.1);
    }

    .policy-section:last-of-type {
      border-bottom: none;
      margin-bottom: 2rem;
    }

    .policy-section h2 {
      font-family: 'Lexend', sans-serif;
      font-size: 1.75rem;
      font-weight: 600;
      color: #D4AF37;
      margin: 0 0 1.5rem 0;
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }

    .policy-section h2 i {
      font-size: 1.5rem;
    }

    .policy-content h3 {
      font-family: 'Lexend', sans-serif;
      font-size: 1.25rem;
      font-weight: 600;
      color: #FFFFFF;
      margin: 1.5rem 0 1rem 0;
    }

    .policy-content p {
      color: rgba(255, 255, 255, 0.8);
      line-height: 1.7;
      margin: 0 0 1rem 0;
      font-size: 1rem;
    }

    .policy-content ul {
      list-style: none;
      padding: 0;
      margin: 1rem 0;
    }

    .policy-content ul li {
      color: rgba(255, 255, 255, 0.8);
      padding: 0.5rem 0;
      padding-left: 2rem;
      position: relative;
      line-height: 1.6;
    }

    .policy-content ul li::before {
      content: '→';
      position: absolute;
      left: 0;
      color: #D4AF37;
      font-weight: bold;
    }

    .policy-content ul li strong {
      color: #D4AF37;
    }

    .info-box, .warning-box {
      display: flex;
      gap: 1rem;
      padding: 1.25rem;
      border-radius: 8px;
      margin: 1.5rem 0;
    }

    .info-box {
      background: rgba(59, 130, 246, 0.1);
      border: 1px solid rgba(59, 130, 246, 0.3);
    }

    .info-box i {
      color: #3B82F6;
      font-size: 1.25rem;
      flex-shrink: 0;
      margin-top: 0.125rem;
    }

    .warning-box {
      background: rgba(251, 146, 60, 0.1);
      border: 1px solid rgba(251, 146, 60, 0.3);
    }

    .warning-box i {
      color: #FB923C;
      font-size: 1.25rem;
      flex-shrink: 0;
      margin-top: 0.125rem;
    }

    .info-box p, .warning-box p {
      margin: 0;
      color: rgba(255, 255, 255, 0.9);
      line-height: 1.6;
    }

    .contact-note {
      margin-top: 1rem;
      padding: 1rem;
      background: rgba(212, 175, 55, 0.05);
      border-radius: 8px;
    }

    .contact-note a {
      color: #D4AF37;
      text-decoration: none;
      font-weight: 600;
      transition: color 0.28s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .contact-note a:hover {
      color: #F4D03F;
    }

    .contact-info {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      margin-top: 1.5rem;
    }

    .contact-item {
      display: flex;
      align-items: flex-start;
      gap: 1rem;
      padding: 1.25rem;
      background: rgba(212, 175, 55, 0.05);
      border: 1px solid rgba(212, 175, 55, 0.2);
      border-radius: 8px;
      transition: all 0.28s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .contact-item:hover {
      background: rgba(212, 175, 55, 0.1);
      transform: translateX(5px);
    }

    .contact-item i {
      color: #D4AF37;
      font-size: 1.5rem;
      margin-top: 0.25rem;
    }

    .contact-item div {
      flex: 1;
    }

    .contact-item strong {
      display: block;
      color: #FFFFFF;
      margin-bottom: 0.25rem;
      font-size: 0.9375rem;
    }

    .contact-item a {
      color: rgba(255, 255, 255, 0.7);
      text-decoration: none;
      font-size: 0.9375rem;
      transition: color 0.28s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .contact-item a:hover {
      color: #D4AF37;
    }

    .back-to-top {
      text-align: center;
      padding-top: 2rem;
      margin-top: 2rem;
      border-top: 1px solid rgba(212, 175, 55, 0.1);
    }

    .btn-primary {
      display: inline-flex;
      align-items: center;
      gap: 0.625rem;
      padding: 0.875rem 2rem;
      background: linear-gradient(135deg, #D4AF37 0%, #F4D03F 100%);
      color: #0A0A0A;
      font-weight: 600;
      font-size: 1rem;
      border-radius: 8px;
      text-decoration: none;
      transition: all 0.28s cubic-bezier(0.4, 0, 0.2, 1);
      box-shadow: 0 4px 15px rgba(212, 175, 55, 0.3);
    }

    .btn-primary:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 20px rgba(212, 175, 55, 0.4);
    }

    @media (max-width: 768px) {
      .privacy-container {
        padding: 1rem;
      }

      h1 {
        font-size: 2rem;
      }

      .content-section {
        padding: 2rem 1.5rem;
      }

      .policy-section h2 {
        font-size: 1.5rem;
      }
    }
  `]
})
export class PrivacyComponent {
  constructor() {}
}
