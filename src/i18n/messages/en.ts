import type { Messages } from './ko';

/** English. Must match the shape of ko.ts. */
const en: Messages = {
  languageName: 'English',
  plan: {
    products: {
      plus_yearly: { title: 'Plus · 1 year', period: 'year', badge: 'Save 35%', note: (monthly: string) => `${monthly}/mo · 7-day free trial` },
      plus_monthly: { title: 'Plus · 1 month', period: 'month' },
      remove_ads: { title: 'Remove ads only', note: 'One-time purchase' },
    },
    benefits: {
      aiUnlimited: { title: 'Unlimited AI notes', body: (free: number) => `Free plan: ${free} a month` },
      roomsUnlimited: { title: 'Unlimited rooms', body: (free: number) => `Free plan: up to ${free}` },
      noAds: { title: 'No ads', body: 'Includes ad removal' },
      backupSharing: { title: 'Auto backup · family sharing', body: 'Coming soon, at no extra cost for Plus' },
    },
  },
};

export default en;
