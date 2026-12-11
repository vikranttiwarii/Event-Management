import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { EventItem, LandingSection, TicketCategory } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { DynamicFormRendererComponent } from '../dynamic-form-renderer/dynamic-form-renderer.component';

@Component({
  selector: 'app-landing-renderer',
  imports: [CommonModule, DatePipe, DynamicFormRendererComponent],
  template: `
    @if (event) {
      @let lp = event.landingPage;
      @let theme = lp.theme;
      <div
        class="lp-root"
        [class]="'tpl-' + lp.template"
        [style.fontFamily]="theme.fontFamily + ', Inter, sans-serif'"
        [style.backgroundColor]="lp.template === 'vibrant-fest' ? '#0f172a' : theme.backgroundColor"
        [style.color]="lp.template === 'vibrant-fest' ? '#f8fafc' : theme.textColor"
      >
        <!-- Hero Banner -->
        <header
          class="lp-hero"
          [style.background]="heroBackground(lp.template, theme.primaryColor, theme.accentColor)"
        >
          @if (lp.customBannerUrl || event.bannerUrl) {
            <div
              class="hero-bg-img"
              [style.backgroundImage]="'url(' + api.resolveAssetUrl(lp.customBannerUrl || event.bannerUrl) + ')'"
            ></div>
            <div class="hero-scrim"></div>
          }

          <div class="lp-container hero-inner">
            <div class="hero-top-meta">
              @if (event.logoUrl || event.organization?.logoUrl) {
                <img
                  class="hero-logo"
                  [src]="api.resolveAssetUrl(event.logoUrl || event.organization?.logoUrl)"
                  alt="Event logo"
                />
              }
              <span class="hero-category">{{ event.category }} • {{ event.mode | uppercase }}</span>
            </div>

            <h1>{{ lp.heroHeading || event.name }}</h1>
            <p class="hero-sub">{{ lp.heroSubheading || event.description }}</p>

            <div class="hero-facts">
              <span>📅 {{ event.date | date: 'fullDate' }}</span>
              <span>⏰ {{ event.startTime }} – {{ event.endTime }}</span>
              <span>📍 {{ event.venue }}</span>
            </div>

            @if (lp.highlights.length > 0) {
              <div class="highlights-row">
                @for (item of lp.highlights; track $index) {
                  <span class="highlight-chip">✓ {{ item }}</span>
                }
              </div>
            }

            <div class="hero-cta-row">
              <a
                href="#register-anchor"
                class="hero-cta"
                [style.background]="lp.template === 'editorial-minimal' ? theme.primaryColor : '#ffffff'"
                [style.color]="lp.template === 'editorial-minimal' ? '#ffffff' : theme.primaryColor"
                [style.borderRadius]="radiusValue(theme.borderRadius)"
                (click)="scrollToRegister($event)"
              >
                {{ lp.heroCtaText || 'Register Now' }} →
              </a>
              @if (event.promoVideoUrl) {
                <a
                  [href]="event.promoVideoUrl"
                  target="_blank"
                  rel="noopener"
                  class="hero-video-btn"
                  [style.borderRadius]="radiusValue(theme.borderRadius)"
                >
                  ▶ Watch Promo Video
                </a>
              }
            </div>
          </div>
        </header>

        <!-- Main Body + Sticky Registration Sidebar -->
        <div class="lp-container lp-main-grid">
          <div class="lp-sections">
            @for (sec of visibleSections(); track sec.id) {
              <section
                class="lp-section-card"
                [style.borderRadius]="radiusValue(theme.borderRadius)"
                [class.dark-card]="lp.template === 'vibrant-fest'"
              >
                <h2 [style.color]="lp.template === 'vibrant-fest' ? '#ffffff' : theme.primaryColor">
                  {{ sec.title }}
                </h2>

                @switch (sec.type) {
                  @case ('about') {
                    @if (sec.content['subtitle']) {
                      <h4 class="sec-subtitle">{{ sec.content['subtitle'] }}</h4>
                    }
                    <p class="sec-body">{{ sec.content['body'] || event.description }}</p>
                  }

                  @case ('schedule') {
                    <div class="timeline-list">
                      @for (item of sec.content['items'] || []; track $index) {
                        <div class="timeline-item" [style.borderLeftColor]="theme.accentColor">
                          <span class="time-pill" [style.color]="theme.primaryColor">{{ item.time }}</span>
                          <div>
                            <strong>{{ item.title }}</strong>
                            @if (item.speaker) {
                              <div class="muted-small">By {{ item.speaker }}</div>
                            }
                            @if (item.description) {
                              <p class="muted-small">{{ item.description }}</p>
                            }
                          </div>
                        </div>
                      }
                    </div>
                  }

                  @case ('speakers') {
                    <div class="speakers-grid">
                      @for (sp of sec.content['items'] || []; track $index) {
                        <div class="speaker-card">
                          <div class="speaker-avatar" [style.background]="theme.primaryColor + '22'">
                            @if (sp.photoUrl) {
                              <img [src]="api.resolveAssetUrl(sp.photoUrl)" [alt]="sp.name" />
                            } @else {
                              <span>{{ (sp.name || 'S')[0] }}</span>
                            }
                          </div>
                          <div>
                            <strong>{{ sp.name }}</strong>
                            <div class="muted-small" [style.color]="theme.accentColor">{{ sp.role }}</div>
                            @if (sp.bio) {
                              <p class="muted-small">{{ sp.bio }}</p>
                            }
                          </div>
                        </div>
                      }
                    </div>
                  }

                  @case ('sponsors') {
                    <div class="sponsors-grid">
                      @for (spon of sec.content['items'] || []; track $index) {
                        <div class="sponsor-tile">
                          @if (spon.logoUrl) {
                            <img [src]="api.resolveAssetUrl(spon.logoUrl)" [alt]="spon.name" />
                          }
                          <strong>{{ spon.name }}</strong>
                          @if (spon.tier) {
                            <span class="muted-small">{{ spon.tier }}</span>
                          }
                        </div>
                      }
                    </div>
                  }

                  @case ('venue') {
                    <div class="venue-box">
                      <p><strong>Address / Platform:</strong> {{ sec.content['address'] || event.venue }}</p>
                      @if (sec.content['directions']) {
                        <p class="muted-small">{{ sec.content['directions'] }}</p>
                      }
                      @if (sec.content['mapLink']) {
                        <a
                          [href]="sec.content['mapLink']"
                          target="_blank"
                          rel="noopener"
                          [style.color]="theme.primaryColor"
                          style="font-weight: 600; font-size: 14px;"
                        >
                          Open Map / Directions ↗
                        </a>
                      }
                    </div>
                  }

                  @case ('faqs') {
                    <div class="faq-list">
                      @for (faq of sec.content['items'] || []; track $index) {
                        <div class="faq-item">
                          <strong>{{ faq.question }}</strong>
                          <p class="muted-small">{{ faq.answer }}</p>
                        </div>
                      }
                    </div>
                  }

                  @case ('contact') {
                    <div class="contact-box">
                      <p><strong>Email:</strong> {{ sec.content['email'] || event.contactEmail }}</p>
                      <p><strong>Phone:</strong> {{ sec.content['phone'] || event.contactPhone }}</p>
                      @if (sec.content['note']) {
                        <p class="muted-small">{{ sec.content['note'] }}</p>
                      }
                    </div>
                  }
                }
              </section>
            }

            @if (event.galleryImages.length > 0) {
              <section
                class="lp-section-card"
                [style.borderRadius]="radiusValue(theme.borderRadius)"
                [class.dark-card]="lp.template === 'vibrant-fest'"
              >
                <h2 [style.color]="lp.template === 'vibrant-fest' ? '#ffffff' : theme.primaryColor">
                  Event Gallery
                </h2>
                <div class="gallery-grid">
                  @for (img of event.galleryImages; track $index) {
                    <img [src]="api.resolveAssetUrl(img)" alt="Event gallery" class="gallery-img" />
                  }
                </div>
              </section>
            }
          </div>

          <aside id="register-anchor" class="lp-sidebar">
            <app-dynamic-form-renderer
              [fields]="event.formFields"
              [ticketCategories]="ticketCategories"
              [registrationStatus]="registrationStatus"
              [primaryColor]="theme.primaryColor"
              [radiusPx]="radiusValue(theme.borderRadius)"
              [ctaText]="lp.heroCtaText || 'Complete Registration'"
              [previewMode]="previewMode"
              [submitting]="submitting"
              [serverError]="serverError"
              [serverFieldErrors]="serverFieldErrors"
              (submitted)="registerSubmitted.emit($event)"
            />
          </aside>
        </div>

        <footer class="lp-footer">
          <div class="lp-container">
            <span>Hosted by <strong>{{ event.organization?.name || event.organizerDetails }}</strong></span>
            <span>• Powered by EventCraft</span>
          </div>
        </footer>
      </div>
    }
  `,
  styles: [`
    .lp-root { min-height: 100vh; }
    .lp-container { max-width: 1180px; margin: 0 auto; padding: 0 20px; }
    .lp-hero {
      position: relative;
      padding: 64px 0 56px;
      color: #ffffff;
      overflow: hidden;
    }
    .tpl-editorial-minimal .lp-hero {
      color: #0f172a;
      border-bottom: 1px solid #e2e8f0;
    }
    .hero-bg-img {
      position: absolute;
      inset: 0;
      background-size: cover;
      background-position: center;
      opacity: 0.28;
    }
    .hero-scrim {
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, rgba(15,23,42,0.45), rgba(15,23,42,0.75));
    }
    .tpl-editorial-minimal .hero-scrim { display: none; }
    .hero-inner { position: relative; z-index: 2; max-width: 860px; }
    .hero-top-meta { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
    .hero-logo {
      width: 48px;
      height: 48px;
      border-radius: 12px;
      object-fit: cover;
      background: #fff;
      padding: 4px;
    }
    .hero-category {
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.08em;
      padding: 4px 12px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.18);
    }
    .tpl-editorial-minimal .hero-category { background: #e2e8f0; color: #334155; }
    .lp-hero h1 { font-size: clamp(28px, 4.5vw, 48px); line-height: 1.12; margin: 0 0 14px; }
    .hero-sub { font-size: 18px; opacity: 0.92; margin: 0 0 20px; max-width: 720px; }
    .hero-facts { display: flex; flex-wrap: wrap; gap: 16px; font-size: 14px; font-weight: 500; margin-bottom: 20px; }
    .highlights-row { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 24px; }
    .highlight-chip {
      padding: 6px 12px;
      border-radius: 999px;
      font-size: 13px;
      font-weight: 600;
      background: rgba(255, 255, 255, 0.16);
    }
    .tpl-editorial-minimal .highlight-chip { background: #eef2ff; color: #3730a3; }
    .hero-cta-row { display: flex; flex-wrap: wrap; gap: 12px; }
    .hero-cta {
      display: inline-flex;
      align-items: center;
      padding: 12px 24px;
      font-weight: 700;
      font-size: 15px;
      box-shadow: 0 6px 20px rgba(15, 23, 42, 0.15);
    }
    .hero-video-btn {
      display: inline-flex;
      align-items: center;
      padding: 12px 20px;
      border: 1px solid rgba(255, 255, 255, 0.5);
      font-weight: 600;
      font-size: 14px;
    }
    .lp-main-grid {
      display: grid;
      grid-template-columns: 1fr 410px;
      gap: 28px;
      padding-top: 36px;
      padding-bottom: 56px;
      align-items: start;
    }
    @media (max-width: 960px) {
      .lp-main-grid { grid-template-columns: 1fr; }
    }
    .lp-sections { display: flex; flex-direction: column; gap: 20px; }
    .lp-section-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      padding: 24px;
    }
    .lp-section-card.dark-card {
      background: #1e293b;
      border-color: #334155;
      color: #f1f5f9;
    }
    .lp-section-card h2 { margin: 0 0 14px; font-size: 22px; }
    .sec-subtitle { margin: 0 0 8px; font-size: 15px; opacity: 0.85; }
    .sec-body { margin: 0; white-space: pre-line; line-height: 1.7; }
    .muted-small { font-size: 13px; opacity: 0.8; margin: 4px 0 0; }
    .timeline-list { display: flex; flex-direction: column; gap: 14px; }
    .timeline-item {
      border-left: 3px solid #06b6d4;
      padding-left: 14px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .time-pill { font-size: 12px; font-weight: 700; text-transform: uppercase; }
    .speakers-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 14px; }
    .speaker-card { display: flex; gap: 12px; align-items: flex-start; padding: 12px; border: 1px solid #e2e8f033; border-radius: 10px; background: rgba(148,163,184,0.08); }
    .speaker-avatar {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      font-weight: 700;
      overflow: hidden;
      flex-shrink: 0;
    }
    .speaker-avatar img { width: 100%; height: 100%; object-fit: cover; }
    .sponsors-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; }
    .sponsor-tile {
      padding: 14px;
      border-radius: 10px;
      border: 1px solid #e2e8f044;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 6px;
    }
    .sponsor-tile img { max-height: 42px; object-fit: contain; }
    .faq-list { display: flex; flex-direction: column; gap: 14px; }
    .faq-item { padding-bottom: 12px; border-bottom: 1px solid #e2e8f033; }
    .faq-item:last-child { border-bottom: none; padding-bottom: 0; }
    .gallery-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 10px; }
    .gallery-img { width: 100%; height: 120px; object-fit: cover; border-radius: 8px; }
    .lp-sidebar { position: sticky; top: 20px; }
    .lp-footer {
      border-top: 1px solid #e2e8f033;
      padding: 20px 0;
      font-size: 13px;
      opacity: 0.75;
    }
    .lp-footer .lp-container { display: flex; flex-wrap: wrap; gap: 8px; justify-content: space-between; }
  `],
})
export class LandingRendererComponent {
  api = inject(ApiService);

  @Input() event: EventItem | null = null;
  @Input() ticketCategories: TicketCategory[] = [];
  @Input() registrationStatus: { isOpen: boolean; reason: string } = { isOpen: true, reason: '' };
  @Input() previewMode = false;
  @Input() submitting = false;
  @Input() serverError = '';
  @Input() serverFieldErrors: Record<string, string> = {};

  @Output() registerSubmitted = new EventEmitter<{
    ticketCategoryId: string;
    answers: Record<string, any>;
  }>();

  visibleSections(): LandingSection[] {
    return [...(this.event?.landingPage?.sections || [])]
      .filter((s) => s.visible)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }

  heroBackground(template: string, primary: string, accent: string): string {
    if (template === 'editorial-minimal') {
      return '#f8fafc';
    }
    if (template === 'vibrant-fest') {
      return `linear-gradient(135deg, #090d16 0%, ${primary} 55%, ${accent} 100%)`;
    }
    return `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)`;
  }

  radiusValue(radius: string): string {
    if (radius === 'sharp') return '2px';
    if (radius === 'pill') return '22px';
    return '12px';
  }

  scrollToRegister(e: Event): void {
    e.preventDefault();
    document.getElementById('register-anchor')?.scrollIntoView({ behavior: 'smooth' });
  }
}
