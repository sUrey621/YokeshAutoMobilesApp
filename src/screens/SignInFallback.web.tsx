import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useClerk } from '@clerk/expo';

export default function SignInFallback({ navigation }: any) {
  const clerk = useClerk();
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [needsCode, setNeedsCode] = useState(false);
  const [debug, setDebug] = useState('');

  const resetForm = () => {
    setEmail('');
    setUsername('');
    setPassword('');
    setName('');
    setCode('');
    setError('');
    setNeedsCode(false);
    setDebug('');
  };

  const handleSignIn = async () => {
    setLoading(true);
    setError('');
    setDebug('');
    try {
      const s = await clerk.client.signIn.create({
        identifier: email || username,
        password,
      });
      setDebug(`signIn status: ${s.status}`);
      if (s.status === 'complete' && s.createdSessionId) {
        await clerk.setActive({ session: s.createdSessionId });
      } else {
        setNeedsCode(true);
      }
    } catch (err: any) {
      const clerkErr = err?.errors?.[0];
      setDebug(`Clerk error: ${clerkErr?.code} - ${clerkErr?.message}`);
      setError(clerkErr?.message || err?.message || 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleCode = async () => {
    setLoading(true);
    setError('');
    try {
      const s = await clerk.client.signIn.attemptFirstFactor({
        strategy: 'email_code',
        code,
      });
      if (s.status === 'complete' && s.createdSessionId) {
        await clerk.setActive({ session: s.createdSessionId });
      } else {
        setError('Sign in incomplete: ' + s.status);
      }
    } catch (err: any) {
      setError(err?.errors?.[0]?.message || err?.message || 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async () => {
    setLoading(true);
    setError('');
    setDebug('');
    try {
      const s = await clerk.client.signUp.create({
        emailAddress: email,
        username: username || undefined,
        password,
        firstName: name,
      });
      setDebug(`signUp status: ${s.status}`);
      if (s.status === 'complete' && s.createdSessionId) {
        await clerk.setActive({ session: s.createdSessionId });
      } else if (s.status === 'missing_requirements') {
        setNeedsCode(true);
      } else {
        setError('Sign up incomplete: ' + s.status);
      }
    } catch (err: any) {
      const clerkErr = err?.errors?.[0];
      setDebug(`Clerk error: ${clerkErr?.code} - ${clerkErr?.message}`);
      setError(clerkErr?.message || err?.message || 'Sign up failed');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEmail = async () => {
    setLoading(true);
    setError('');
    try {
      const s = await clerk.client.signUp.attemptEmailAddressVerification({ code });
      if (s.status === 'complete' && s.createdSessionId) {
        await clerk.setActive({ session: s.createdSessionId });
      } else {
        setError('Verification incomplete: ' + s.status);
      }
    } catch (err: any) {
      setError(err?.errors?.[0]?.message || err?.message || 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  const toggleMode = () => {
    resetForm();
    setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in');
  };

  return (
    <ScrollView contentContainerStyle={styles.scrollContainer}>
      <View style={styles.container}>
        <Text style={styles.title}>{mode === 'sign-in' ? 'Sign In' : 'Create Account'}</Text>
        <Text style={styles.subtitle}>to Yokesh Auto Mobiles</Text>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {debug ? <Text style={styles.debug}>{debug}</Text> : null}

        {!needsCode ? (
          <>
            {mode === 'sign-up' && (
              <>
                <TextInput
                  style={styles.input}
                  placeholder="Full Name"
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="words"
                />
                <TextInput
                  style={styles.input}
                  placeholder="Email"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
                <TextInput
                  style={styles.input}
                  placeholder="Username (unique)"
                  value={username}
                  onChangeText={setUsername}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </>
            )}

            {mode === 'sign-in' && (
              <TextInput
                style={styles.input}
                placeholder="Email or Username"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
              />
            )}

            <TextInput
              style={styles.input}
              placeholder="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />

            <TouchableOpacity
              style={styles.button}
              onPress={mode === 'sign-in' ? handleSignIn : handleSignUp}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>
                  {mode === 'sign-in' ? 'Sign In' : 'Create Account'}
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity onPress={toggleMode}>
              <Text style={styles.toggleText}>
                {mode === 'sign-in'
                  ? "Don't have an account? Sign Up"
                  : 'Already have an account? Sign In'}
              </Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={styles.info}>
              Enter the verification code sent to your email
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Verification Code"
              value={code}
              onChangeText={setCode}
              autoCapitalize="none"
            />
            <TouchableOpacity
              style={styles.button}
              onPress={mode === 'sign-in' ? handleCode : handleVerifyEmail}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>Verify</Text>
              )}
            </TouchableOpacity>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContainer: { flexGrow: 1, justifyContent: 'center' },
  container: { flex: 1, justifyContent: 'center', paddingHorizontal: 16, maxWidth: 400, alignSelf: 'center' },
  title: { fontSize: 24, fontWeight: 'bold', textAlign: 'center', marginBottom: 4 },
  subtitle: { fontSize: 14, color: '#6b7280', textAlign: 'center', marginBottom: 24 },
  hint: { fontSize: 12, color: '#6b7280', marginTop: -8, marginBottom: 12 },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 12,
  },
  button: {
    backgroundColor: '#4f46e5',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 16,
  },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  toggleText: { color: '#4f46e5', textAlign: 'center', marginTop: 8 },
  error: { color: '#dc2626', textAlign: 'center', marginBottom: 12, padding: 8, backgroundColor: '#fef2f2', borderRadius: 8 },
  debug: { color: '#6b7280', textAlign: 'center', marginBottom: 12, fontSize: 12 },
  info: { textAlign: 'center', marginBottom: 12, color: '#374151' },
});
