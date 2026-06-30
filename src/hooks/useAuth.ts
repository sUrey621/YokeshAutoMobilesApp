import { useAuth, useClerk } from '@clerk/expo';

export function useAdminAuth() {
  const { isSignedIn, isLoaded } = useAuth();
  const clerk = useClerk();

  const signOut = () => clerk?.signOut();

  const checkAuth = async (): Promise<boolean> => {
    return isLoaded && !!isSignedIn;
  };

  const login = async (email: string, password: string): Promise<boolean> => {
    if (!clerk) return false;
    try {
      const signIn = await clerk.client.signIn.create({
        identifier: email.toLowerCase().trim(),
        strategy: 'password',
        password,
      });
      return signIn.status === 'complete';
    } catch {
      return false;
    }
  };

  const logout = async (): Promise<void> => {
    await clerk?.signOut();
  };

  return { isSignedIn, isLoaded, checkAuth, login, logout };
}
