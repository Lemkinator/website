// UI chrome strings only (nav, footer, buttons). Page/content prose lives in
// the content collections as per-locale Markdown, not here.

export const locales = ['en', 'de'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'en';

export const ui = {
  en: {
    'nav.home': 'Home',
    'nav.apps': 'Apps',
    'nav.media': 'Media',
    'nav.about': 'About',
    'nav.lang': 'DE',
    'footer.rights': 'All rights reserved.',
    'footer.imprint': 'Imprint',
    'footer.privacy': 'Privacy',
    'consent.label': 'Consent',
    'consent.text':
      'May this website load videos and comments directly? This sends data to YouTube, giscus and GitHub.',
    'consent.allow': 'Allow',
    'consent.deny': 'Decline',
    'consent.close': 'Close',
    'embed.playVideo': 'Play video',
    'embed.videoNote': 'Playing sends data to YouTube.',
    'embed.rememberVideos': 'Always load videos',
    'embed.rememberComments': 'Always load comments',
    'embed.commentsTitle': 'Comments',
    'embed.commentsNote': 'Comments run on giscus and GitHub. Loading them sends your IP address to both services.',
    'embed.loadComments': 'Load comments',
    'footer.contactMe': 'Contact Me',
    'footer.contact': 'Contact',
    'footer.support': 'Support',
    'footer.firstMeeting': 'First Meeting',
    'footer.links': 'Links',
    'footer.sourceCode': 'Website Source Code',
    'footer.aiContentNotice': 'Some images on this website were created with AI.',
    'gallery.goToSlide': 'Go to slide {n} of {total}',
    'gallery.prev': 'Previous slide',
    'gallery.next': 'Next slide',
    'privacy.title': 'Privacy Policy',
    'privacy.lastUpdated': 'This statement was last updated on {date}.',
    'home.mediaTagline': 'Cinematic / Freestyle FPV',
    'command.trigger': 'Search',
    'command.placeholder': 'Jump to a page or project…',
    'command.empty': 'No matches',
    'command.switchLang': 'Switch to Deutsch',
  },
  de: {
    'nav.home': 'Start',
    'nav.apps': 'Apps',
    'nav.media': 'Media',
    'nav.about': 'About',
    'nav.lang': 'EN',
    'footer.rights': 'Alle Rechte vorbehalten.',
    'footer.imprint': 'Impressum',
    'footer.privacy': 'Datenschutz',
    'consent.label': 'Einwilligung',
    'consent.text':
      'Darf diese Website Videos und Kommentare direkt laden? Dabei gehen Daten an YouTube, giscus und GitHub.',
    'consent.allow': 'Erlauben',
    'consent.deny': 'Ablehnen',
    'consent.close': 'Schließen',
    'embed.playVideo': 'Video abspielen',
    'embed.videoNote': 'Beim Abspielen gehen Daten an YouTube.',
    'embed.rememberVideos': 'Videos immer laden',
    'embed.rememberComments': 'Kommentare immer laden',
    'embed.commentsTitle': 'Kommentare',
    'embed.commentsNote':
      'Die Kommentare kommen von giscus und GitHub. Beim Laden erhalten beide Dienste Ihre IP-Adresse.',
    'embed.loadComments': 'Kommentare laden',
    'footer.contactMe': 'Kontaktier mich',
    'footer.contact': 'Kontakt',
    'footer.support': 'Support',
    'footer.firstMeeting': 'Erstgespräch',
    'footer.links': 'Links',
    'footer.sourceCode': 'Website Source Code',
    'footer.aiContentNotice': 'Einige Bilder auf dieser Website sind mit KI erstellt.',
    'gallery.goToSlide': 'Zu Bild {n} von {total} wechseln',
    'gallery.prev': 'Vorheriges Bild',
    'gallery.next': 'Nächstes Bild',
    'privacy.title': 'Datenschutzerklärung',
    'privacy.lastUpdated': 'Diese Aussage wurde zuletzt am {date} aktualisiert.',
    'home.mediaTagline': 'Cinematic / Freestyle FPV',
    'command.trigger': 'Suche',
    'command.placeholder': 'Springe zu einer Seite oder einem Projekt…',
    'command.empty': 'Keine Treffer',
    'command.switchLang': 'Auf Englisch wechseln',
  },
} as const;

// Locale-varying hrefs that aren't simple label translations (the Calendly
// booking link differs per locale, not just its anchor text).
export const footerLinks = {
  en: {
    firstMeeting: 'https://calendly.com/leonard-lemke/first-meeting',
  },
  de: {
    firstMeeting: 'https://calendly.com/leonard-lemke/erstgesprach',
  },
} as const;

export function useTranslations(locale: Locale) {
  return function t(key: keyof (typeof ui)['en']): string {
    return ui[locale][key] ?? ui[defaultLocale][key];
  };
}

// Shared by Seo.astro and LangToggle.astro: both must agree on this path
// or they disagree about where the alternate-locale page lives.
export function getLocaleAgnosticPath(locale: Locale, pathname: string): string {
  return locale === defaultLocale ? pathname : pathname.replace(new RegExp(`^/${locale}`), '') || '/';
}
