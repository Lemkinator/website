type Service = 'youtube' | 'giscus';

const BANNER_KEY = 'embed-consent-banner';
const consentKey = (service: Service) => `embed-consent-${service}`;

function hasConsent(service: Service): boolean {
  try {
    return localStorage.getItem(consentKey(service)) === 'granted';
  } catch {
    return false;
  }
}

function setConsent(service: Service, allowed: boolean): void {
  closeBanner(localStorageOrNull());
  try {
    if (allowed) {
      localStorage.setItem(consentKey(service), 'granted');
      return;
    }
    localStorage.removeItem(consentKey(service));
    // giscus's client.js keeps its sign-in token under this key on the embedding site.
    if (service === 'giscus') localStorage.removeItem('giscus-session');
  } catch {
    /* private mode: the choice lasts for this page view only */
  }
}

function localStorageOrNull(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

function closeBanner(storage: Storage | null): void {
  document.querySelector<HTMLElement>('[data-consent-banner]')?.setAttribute('hidden', '');
  storage?.setItem(BANNER_KEY, 'answered');
}

function initBanner(): void {
  const banner = document.querySelector<HTMLElement>('[data-consent-banner]');
  const storage = localStorageOrNull();
  if (!banner || !storage || !document.querySelector('[data-embed-load]')) return;
  if (storage.getItem(BANNER_KEY) || sessionStorage.getItem(BANNER_KEY)) return;

  banner.querySelector('[data-consent-allow]')?.addEventListener('click', () => {
    setConsent('youtube', true);
    setConsent('giscus', true);
    document.querySelectorAll<HTMLElement>('[data-video-embed]').forEach((embed) => loadVideo(embed, false));
    document.querySelectorAll<HTMLElement>('[data-comments-embed]').forEach(loadComments);
  });
  banner.querySelector('[data-consent-deny]')?.addEventListener('click', () => closeBanner(storage));
  banner.querySelector('[data-consent-close]')?.addEventListener('click', () => closeBanner(sessionStorage));
  banner.hidden = false;
}

function rememberIfChecked(embed: HTMLElement, service: Service): void {
  if (embed.querySelector<HTMLInputElement>('[data-embed-remember]')?.checked) setConsent(service, true);
}

function initConsentToggles(): void {
  document.querySelectorAll<HTMLInputElement>('[data-consent-toggle]').forEach((toggle) => {
    const service = toggle.dataset.consentToggle as Service;
    toggle.checked = hasConsent(service);
    toggle.addEventListener('change', () => setConsent(service, toggle.checked));
  });
}

export function initEmbeds(): void {
  initConsentToggles();

  document.querySelectorAll<HTMLElement>('[data-video-embed]').forEach((embed) => {
    embed.querySelector('[data-embed-load]')?.addEventListener('click', () => {
      rememberIfChecked(embed, 'youtube');
      loadVideo(embed, true).focus();
    });
    if (hasConsent('youtube')) loadVideo(embed, false);
  });

  document.querySelectorAll<HTMLElement>('[data-comments-embed]').forEach((embed) => {
    embed.querySelector('[data-embed-load]')?.addEventListener('click', () => {
      rememberIfChecked(embed, 'giscus');
      loadComments(embed);
      embed.tabIndex = -1;
      embed.focus({ preventScroll: true });
    });
    // GitHub sends the visitor back with this parameter after a sign-in that started in the loaded comments.
    if (hasConsent('giscus') || new URLSearchParams(location.search).has('giscus')) loadComments(embed);
  });

  initBanner();
}

function loadVideo(embed: HTMLElement, autoplay: boolean): HTMLIFrameElement {
  const loaded = embed.querySelector('iframe');
  if (loaded) return loaded;
  const iframe = document.createElement('iframe');
  iframe.loading = 'lazy';
  iframe.title = embed.dataset.videoTitle ?? '';
  iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
  iframe.referrerPolicy = 'strict-origin-when-cross-origin';
  iframe.allowFullscreen = true;
  iframe.src = `https://www.youtube-nocookie.com/embed/${embed.dataset.videoEmbed}${autoplay ? '?autoplay=1' : ''}`;
  embed.replaceChildren(iframe);
  return iframe;
}

function loadComments(embed: HTMLElement): void {
  const template = embed.querySelector('template');
  if (template) embed.replaceChildren(document.importNode(template.content, true));
}
