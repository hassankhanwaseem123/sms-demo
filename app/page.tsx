import { redirect } from 'next/navigation';
import { getCurrentUser, portalHome } from '@/lib/session';

export default async function HomePage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  redirect(portalHome(user.role));
}
