import type { Metadata } from 'next';
import { landing } from '@/content/public/landing';
import { LANDING_PATH } from '@/lib/public-site';
import { pageMetadata } from '@/lib/public-seo';
import { LandingView } from '@/components/public/landing-view';

export const metadata: Metadata = pageMetadata({
  title: landing.meta.title,
  description: landing.meta.description,
  path: LANDING_PATH,
  keywords: landing.meta.keywords,
});

export default function WelcomePage() {
  return <LandingView content={landing} />;
}
