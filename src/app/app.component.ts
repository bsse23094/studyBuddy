import { AfterViewInit, Component, HostListener, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationEnd, Router, RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Subscription, filter } from 'rxjs';
import { FooterComponent } from './components/footer/footer.component';
import { SmoothScrollService } from './services/smooth-scroll.service';

@Component({
  selector: 'app-root',
  imports: [CommonModule, FormsModule, RouterOutlet, RouterLink, RouterLinkActive, FooterComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent implements AfterViewInit, OnDestroy {
  title = 'StudyBuddy';
  isMobileMenuOpen = false;
  isCommandPaletteOpen = false;
  commandQuery = '';

  readonly commands = [
    { label: 'Overview', description: 'Your study command center', icon: 'fa-house', route: '/home', shortcut: 'G H' },
    { label: 'Ask the tutor', description: 'Work through a difficult concept', icon: 'fa-wand-magic-sparkles', route: '/chat', shortcut: 'G A' },
    { label: 'Start a focus session', description: 'Set a distraction-free timer', icon: 'fa-bullseye', route: '/focus', shortcut: 'G F' },
    { label: 'Practice with a quiz', description: 'Test and strengthen recall', icon: 'fa-brain', route: '/quiz', shortcut: 'G Q' },
    { label: 'Review flashcards', description: 'Clear your spaced-repetition queue', icon: 'fa-layer-group', route: '/flashcards', shortcut: 'G R' },
    { label: 'Open study library', description: 'Upload and manage source material', icon: 'fa-folder-open', route: '/documents', shortcut: 'G L' },
    { label: 'Plan my routine', description: 'Build a realistic study schedule', icon: 'fa-calendar-days', route: '/routine', shortcut: 'G P' },
    { label: 'View progress', description: 'Inspect patterns and mastery', icon: 'fa-chart-line', route: '/progress', shortcut: 'G S' },
    { label: 'Settings', description: 'Personalize your workspace', icon: 'fa-sliders', route: '/settings', shortcut: 'G ,' }
  ];

  private navigationSubscription?: Subscription;

  constructor(
    private router: Router,
    private smoothScroll: SmoothScrollService
  ) {}

  ngAfterViewInit(): void {
    this.smoothScroll.init();
    this.navigationSubscription = this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe(() => window.setTimeout(() => this.smoothScroll.scrollToTop()));
  }

  ngOnDestroy(): void {
    this.navigationSubscription?.unsubscribe();
    this.smoothScroll.ngOnDestroy();
  }

  get filteredCommands() {
    const query = this.commandQuery.trim().toLowerCase();
    if (!query) return this.commands;
    return this.commands.filter(command =>
      `${command.label} ${command.description}`.toLowerCase().includes(query)
    );
  }

  toggleMobileMenu() {
    if (this.isMobileMenuOpen) this.closeMobileMenu();
    else { this.isMobileMenuOpen = true; setTimeout(() => document.querySelector<HTMLButtonElement>('.mobile-menu-panel .close-btn')?.focus()); }
  }

  closeMobileMenu() {
    const wasOpen = this.isMobileMenuOpen;
    this.isMobileMenuOpen = false;
    if (wasOpen) document.querySelector<HTMLButtonElement>('.hamburger-btn')?.focus();
  }

  openCommandPalette(): void {
    this.commandQuery = '';
    this.isCommandPaletteOpen = true;
  }

  closeCommandPalette(): void {
    this.isCommandPaletteOpen = false;
  }

  runCommand(route: string): void {
    this.router.navigateByUrl(route);
    this.closeCommandPalette();
    this.closeMobileMenu();
  }

  @HostListener('document:keydown', ['$event'])
  handleKeyboard(event: KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.isCommandPaletteOpen ? this.closeCommandPalette() : this.openCommandPalette();
    }

    if (event.key === 'Tab' && this.isMobileMenuOpen) {
      const focusable = Array.from(document.querySelectorAll<HTMLElement>('.mobile-menu-panel button, .mobile-menu-panel a'));
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
    if (event.key === 'Escape') {
      this.closeCommandPalette();
      this.closeMobileMenu();
    }
  }
}
