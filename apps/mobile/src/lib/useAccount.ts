import { authClient } from './auth';

/** Whose app this is, from the session kept on the phone. */
export function useAccount() {
  const { data } = authClient.useSession();
  const user = data?.user as
    { email?: string; username?: string; displayUsername?: string } | undefined;
  return { name: user?.displayUsername ?? user?.username ?? '…', email: user?.email ?? '…' };
}
