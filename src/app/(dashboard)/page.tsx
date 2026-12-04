/**
 * Home is Content. The dashboard stays out of the app until what it shows is
 * decided (bd startsim-x1r3i).
 */
import { redirect } from 'next/navigation';

export default function HomePage() {
  redirect('/content');
}
