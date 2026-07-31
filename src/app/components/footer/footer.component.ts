import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [RouterLink],
  template: `
    <footer class="site-footer">
      <div class="footer-top">
        <div class="footer-intro">
          <span class="footer-kicker">StudyBuddy / Learning OS</span>
          <h2>Make every study<br><em>session count.</em></h2>
          <p>A private workspace for understanding, retrieval, and repeatable progress.</p>
          <div class="footer-socials">
            <a href="https://github.com/bsse23094/studyBuddy" target="_blank" rel="noopener noreferrer" aria-label="StudyBuddy on GitHub"><i class="fa-brands fa-github"></i></a>
            <a href="https://www.linkedin.com/in/ahmed-ayyan-8b25b72b0/" target="_blank" rel="noopener noreferrer" aria-label="Creator on LinkedIn"><i class="fa-brands fa-linkedin-in"></i></a>
          </div>
        </div>

        <nav class="footer-nav" aria-label="Study tools">
          <span>Study tools</span>
          <a routerLink="/chat">AI tutor <i>↗</i></a>
          <a routerLink="/quiz">Quiz lab <i>↗</i></a>
          <a routerLink="/flashcards">Recall decks <i>↗</i></a>
          <a routerLink="/focus">Focus timer <i>↗</i></a>
        </nav>

        <nav class="footer-nav" aria-label="Workspace">
          <span>Workspace</span>
          <a routerLink="/documents">Source library <i>↗</i></a>
          <a routerLink="/routine">Routine builder <i>↗</i></a>
          <a routerLink="/progress">Progress signals <i>↗</i></a>
          <a routerLink="/settings">Settings <i>↗</i></a>
        </nav>

        <nav class="footer-nav" aria-label="Support">
          <span>Support</span>
          <a routerLink="/faq">FAQ <i>↗</i></a>
          <a routerLink="/privacy">Privacy <i>↗</i></a>
          <a routerLink="/terms">Terms <i>↗</i></a>
          <a href="mailto:ahmedayyan555@gmail.com">Contact <i>↗</i></a>
        </nav>
      </div>
      <div class="footer-bottom">
        <span>© {{ currentYear }} StudyBuddy</span>
        <span>Private by default <i></i> Built for deep work</span>
        <span>Angular / Local-first</span>
      </div>
    </footer>
  `,
  styles: [`
    .site-footer { overflow: hidden; border-top: 4px solid var(--paper); background: #090909; color: var(--paper); }
    .footer-top { display: grid; width: min(calc(100% - 2.5rem), 1280px); margin: 0 auto; grid-template-columns: minmax(260px,1.55fr) repeat(3,minmax(130px,.62fr)); gap: clamp(1.5rem,4vw,4.5rem); padding: clamp(3rem,7vw,6rem) 0; }
    .footer-kicker,.footer-nav > span,.footer-bottom { font-family: var(--font-mono); font-size: .56rem; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; }
    .footer-kicker { color: var(--signal); }
    .footer-intro h2 { margin: 1.4rem 0; color: var(--paper); font-family: var(--font-display); font-size: clamp(2.5rem,5vw,5rem); font-weight: 700; letter-spacing: -.09em; line-height: .78; text-transform: uppercase; }
    .footer-intro h2 em { color: var(--signal); font-style: normal; }
    .footer-intro p { max-width: 360px; color: var(--text-tertiary); font-size: .92rem; }
    .footer-socials { display: flex; margin-top: 1.6rem; gap: .6rem; }
    .footer-socials a { display: grid; width: 38px; height: 38px; place-items: center; border: 1px solid rgba(244,240,231,.42); color: var(--paper); }
    .footer-socials a:hover { border-color: var(--signal); background: var(--signal); color: var(--ink); transform: translate(3px,3px); box-shadow: -3px -3px 0 var(--paper); }
    .footer-nav { display: grid; min-width: 0; align-content: start; gap: .72rem; }
    .footer-nav > span { margin-bottom: .45rem; color: var(--signal); }
    .footer-nav a { display: flex; min-width: 0; padding-bottom: .54rem; justify-content: space-between; gap: .5rem; border-bottom: 1px solid rgba(244,240,231,.18); color: var(--text-secondary); font-size: .78rem; overflow-wrap: anywhere; }
    .footer-nav a i { color: var(--signal); font-family: var(--font-mono); font-size: .7rem; font-style: normal; }
    .footer-nav a:hover { border-color: var(--signal); color: var(--paper); }
    .footer-bottom { display: flex; width: min(calc(100% - 2.5rem), 1280px); margin: 0 auto; padding: 1rem 0; justify-content: space-between; gap: 1rem; border-top: 1px solid rgba(244,240,231,.3); color: var(--text-tertiary); }
    .footer-bottom span:nth-child(2) { display: inline-flex; align-items: center; gap: .45rem; color: var(--paper); }
    .footer-bottom i { width: 6px; height: 6px; background: var(--signal); }
    @media (max-width: 980px) { .footer-top { grid-template-columns: repeat(3,minmax(0,1fr)); gap: 2rem; } .footer-intro { grid-column: 1 / -1; } }
    @media (max-width: 640px) { .footer-top { grid-template-columns: 1fr; gap: 2rem; padding-block: 3rem; } .footer-intro h2 { font-size: clamp(2.6rem,13vw,4rem); } .footer-nav { gap: .55rem; } .footer-bottom { flex-direction: column; align-items: flex-start; } }
  `]
})
export class FooterComponent {
  currentYear = new Date().getFullYear();
}
