import { Injectable, NgZone, OnDestroy, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

@Injectable({ providedIn: 'root' })
export class SmoothScrollService implements OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly zone = inject(NgZone);
  private lenis: Lenis | null = null;
  private initialized = false;
  private readonly updateTrigger = () => ScrollTrigger.update();
  private readonly tick = (time: number) => this.lenis?.raf(time * 1000);

  init(): void {
    if (this.initialized || !isPlatformBrowser(this.platformId)) return;
    this.initialized = true;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    this.zone.runOutsideAngular(() => {
      gsap.registerPlugin(ScrollTrigger);
      this.lenis = new Lenis({
        duration: 1.05,
        smoothWheel: true,
        syncTouch: false,
        anchors: { offset: -88 }
      });

      this.lenis.on('scroll', this.updateTrigger);
      gsap.ticker.add(this.tick);
      gsap.ticker.lagSmoothing(0);
      window.setTimeout(() => ScrollTrigger.refresh(), 80);
    });
  }

  scrollToTop(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    if (this.lenis) {
      this.lenis.scrollTo(0, { immediate: true });
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }

  ngOnDestroy(): void {
    if (!this.lenis) return;
    this.lenis.off('scroll', this.updateTrigger);
    gsap.ticker.remove(this.tick);
    this.lenis.destroy();
    this.lenis = null;
  }
}
