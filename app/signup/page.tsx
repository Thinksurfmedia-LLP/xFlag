import type { Metadata } from 'next';
import SignupCheckout, { type SignupLeague, type SignupOrganization } from '@/components/signup/SignupCheckout';
import { getLiveOrganization, getLiveSignupLeagues } from '@/lib/flagmag';

export const metadata: Metadata = {
  title: 'Register | XFlag Football',
  description: 'Sign up as a free agent, register a team, or make a custom payment with xflagfootball.',
};

// Registration for xflagfootball only — this page has no ?org= param
// (unlike flagmag's shared /signup route) since every visitor here is
// registering with this one organization.
// ?category= (e.g. Youth) narrows the leagues offered to that category.
export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const { category } = await searchParams;
  const [organization, leagues] = await Promise.all([
    getLiveOrganization() as Promise<SignupOrganization | null>,
    getLiveSignupLeagues(typeof category === 'string' ? category : undefined) as Promise<SignupLeague[]>,
  ]);

  return (
    <SignupCheckout
      organization={organization}
      leagues={leagues || []}
      category={typeof category === 'string' ? category : undefined}
    />
  );
}
