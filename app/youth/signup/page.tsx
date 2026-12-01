import type { Metadata } from 'next';
import SignupCheckout, { type SignupLeague, type SignupOrganization } from '@/components/signup/SignupCheckout';
import { getLiveOrganization, getLiveSignupLeagues } from '@/lib/flagmag';
import { YOUTH_CATEGORY } from '@/lib/youth';

export const metadata: Metadata = {
  title: 'Youth Register | XFlag Football',
  description: 'Register a child for a youth flag football league with xflagfootball.',
};

// Same checkout as /signup, limited to leagues in the Youth category.
export default async function YouthSignupPage() {
  const [organization, leagues] = await Promise.all([
    getLiveOrganization() as Promise<SignupOrganization | null>,
    getLiveSignupLeagues(YOUTH_CATEGORY) as Promise<SignupLeague[]>,
  ]);

  return (
    <SignupCheckout
      organization={organization}
      leagues={leagues || []}
      category={YOUTH_CATEGORY}
    />
  );
}
