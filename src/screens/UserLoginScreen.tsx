import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator
} from 'react-native';
import { useClerk, useAuth } from '@clerk/expo';
import { theme } from '../constants/theme';

interface UserLoginScreenProps {
  navigation: any;
}

type AuthMode = 'sign-in' | 'sign-up' | 'verify';

export default function UserLoginScreen({ navigation }: UserLoginScreenProps) {
  const clerk = useClerk();
  const { isSignedIn } = useAuth();

  // Redirect if already signed in
  if (isSignedIn) {
    navigation.reset({ index: 0, routes: [{ name: 'CustomerTabs' }] });
    return null;
  }

  const [mode, setMode] = useState<AuthMode>('sign-in');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const detectType = (value: string): 'email' | 'phone' | null => {
    const trimmed = value.trim();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return 'email';
    const digits = trimmed.replace(/\D/g, '');
    if (/^[6-9]\d{9}$/.test(digits)) return 'phone';
    return null;
  };

  const formatPhone = (value: string): string => {
    const digits = value.replace(/\D/g, '');
    return digits.startsWith('+91') ? digits : `+91${digits}`;
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!identifier.trim()) {
      newErrors.identifier = 'Email or mobile number is required';
    } else if (!detectType(identifier)) {
      newErrors.identifier = 'Enter a valid email or 10-digit mobile number';
    }

    if (!password.trim() || password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters';
    }

    if (mode === 'sign-up') {
      if (!fullName.trim()) {
        newErrors.fullName = 'Full name is required';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const signInErrorTitle = (err: any): string => {
    if (err?.status === 422) return 'Invalid Credentials';
    if (err?.message?.includes('not found')) return 'Account Not Found';
    return 'Sign In Failed';
  };

  const handleSignIn = async () => {
    if (!validateForm()) return;
    if (!clerk) return;

    setLoading(true);
    try {
      const type = detectType(identifier);
      const ident = type === 'email' ? identifier.trim().toLowerCase() : formatPhone(identifier);

      const result = await clerk.client.signIn.create({
        identifier: ident,
        strategy: 'password',
        password,
      });

      if (result.status === 'complete' && result.createdSessionId) {
        await clerk.setActive({ session: result.createdSessionId });
        navigation.reset({ index: 0, routes: [{ name: 'CustomerTabs' }] });
      } else if (result.status === 'needs_client_trust') {
        await clerk.client.resetSignIn();
        const signIn2 = await clerk.client.signIn.create({ identifier: ident });
        const { error } = await signIn2.__internal_future.password({
          password,
          ...(type === 'email' ? { emailAddress: ident } : { phoneNumber: ident }),
        } as any);
        if (error) return;
        const session = clerk.session || clerk.client.sessions?.[0];
        if (session) {
          await clerk.setActive({ session: session.id });
          navigation.reset({ index: 0, routes: [{ name: 'CustomerTabs' }] });
        }
      }
    } catch (err: any) {
      Alert.alert(signInErrorTitle(err), err?.errors?.[0]?.message || err?.message || 'Failed to sign in');
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async () => {
    if (!validateForm()) return;
    if (!clerk) return;

    setLoading(true);
    try {
      const type = detectType(identifier);
      const params: Record<string, string> = {
        firstName: fullName.trim(),
        password,
      };

      if (type === 'email') {
        params.emailAddress = identifier.trim().toLowerCase();
      } else {
        params.phoneNumber = formatPhone(identifier);
      }

      const signUp = await clerk.client.signUp.create(params);

      if (signUp.unverifiedFields?.includes('email_address')) {
        await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
        setMode('verify');
      } else if (signUp.unverifiedFields?.includes('phone_number')) {
        await signUp.preparePhoneNumberVerification({ strategy: 'phone_code' });
        setMode('verify');
      } else if (signUp.status === 'complete') {
        navigation.reset({ index: 0, routes: [{ name: 'CustomerTabs' }] });
      }
    } catch (err: any) {
      Alert.alert('Sign Up Failed', err?.errors?.[0]?.message || err?.message || 'Failed to sign up');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    if (!clerk) return;

    setLoading(true);
    try {
      const signUp = clerk.client.signUp;
      if (signUp.unverifiedFields?.includes('email_address')) {
        const result = await signUp.attemptEmailAddressVerification({ code });
        if (result.status === 'complete') {
          navigation.reset({ index: 0, routes: [{ name: 'CustomerTabs' }] });
        }
      } else if (signUp.unverifiedFields?.includes('phone_number')) {
        const result = await signUp.attemptPhoneNumberVerification({ code });
        if (result.status === 'complete') {
          navigation.reset({ index: 0, routes: [{ name: 'CustomerTabs' }] });
        }
      }
    } catch (err: any) {
      Alert.alert('Verification Failed', err?.errors?.[0]?.message || err?.message || 'Invalid code');
    } finally {
      setLoading(false);
    }
  };

  if (mode === 'verify') {
    return (
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Verify Your Email</Text>
          <Text style={styles.headerSubtitle}>
            A verification code was sent to {identifier}
          </Text>
        </View>

        <View style={styles.form}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Verification Code</Text>
            <TextInput
              style={[styles.input, errors.code && styles.inputError]}
              placeholder="Enter 6-digit code"
              placeholderTextColor={theme.colors.textMuted}
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              maxLength={6}
              autoFocus
            />
          </View>

          <Pressable
            style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
            onPress={handleVerify}
            disabled={loading || code.length < 6}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitBtnText}>Verify & Continue</Text>
            )}
          </Pressable>

          <Pressable
            style={styles.switchBtn}
            onPress={() => setMode('sign-up')}
          >
            <Text style={styles.switchBtnText}>Back to registration</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={styles.headerTitle}>
            {mode === 'sign-in' ? 'Welcome Back' : 'Create Account'}
          </Text>
          <Text style={styles.headerSubtitle}>
            {mode === 'sign-in'
              ? 'Sign in with your email or mobile number'
              : 'Register to book appointments and manage your vehicle'}
          </Text>
        </View>

        <View style={styles.form}>
          {mode === 'sign-up' && (
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Full Name *</Text>
              <TextInput
                style={[styles.input, errors.fullName && styles.inputError]}
                placeholder="Enter your full name"
                placeholderTextColor={theme.colors.textMuted}
                value={fullName}
                onChangeText={setFullName}
                autoCapitalize="words"
              />
              {errors.fullName && <Text style={styles.errorText}>{errors.fullName}</Text>}
            </View>
          )}

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email or Mobile Number *</Text>
            <TextInput
              style={[styles.input, errors.identifier && styles.inputError]}
              placeholder="Enter email or 10-digit mobile"
              placeholderTextColor={theme.colors.textMuted}
              keyboardType="default"
              autoCapitalize="none"
              value={identifier}
              onChangeText={setIdentifier}
            />
            {errors.identifier && <Text style={styles.errorText}>{errors.identifier}</Text>}
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Password *</Text>
            <TextInput
              style={[styles.input, errors.password && styles.inputError]}
              placeholder="Enter password (min 6 chars)"
              placeholderTextColor={theme.colors.textMuted}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />
            {errors.password && <Text style={styles.errorText}>{errors.password}</Text>}
          </View>

          <Pressable
            style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
            onPress={mode === 'sign-in' ? handleSignIn : handleSignUp}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitBtnText}>
                {mode === 'sign-in' ? 'Sign In' : 'Create Account'}
              </Text>
            )}
          </Pressable>

          <Pressable
            style={styles.switchBtn}
            onPress={() => setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in')}
          >
            <Text style={styles.switchBtnText}>
              {mode === 'sign-in'
                ? "Don't have an account? Register"
                : 'Already have an account? Sign In'}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background
  },
  scrollView: {
    flex: 1
  },
  scrollContent: {
    flexGrow: 1
  },
  header: {
    backgroundColor: theme.colors.secondary,
    padding: theme.spacing.xl,
    paddingTop: 60
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: theme.colors.white
  },
  headerSubtitle: {
    fontSize: 14,
    color: theme.colors.textMuted,
    marginTop: theme.spacing.sm
  },
  form: {
    padding: theme.spacing.lg,
    flex: 1
  },
  inputGroup: {
    marginBottom: theme.spacing.lg
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.text,
    marginBottom: theme.spacing.sm
  },
  input: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    fontSize: 16,
    backgroundColor: theme.colors.surface,
    color: theme.colors.text
  },
  inputError: {
    borderColor: theme.colors.error
  },
  errorText: {
    fontSize: 12,
    color: theme.colors.error,
    marginTop: 4
  },
  submitBtn: {
    backgroundColor: theme.colors.primary,
    padding: theme.spacing.lg,
    borderRadius: theme.borderRadius.lg,
    alignItems: 'center',
    marginTop: theme.spacing.md
  },
  submitBtnDisabled: {
    opacity: 0.6
  },
  submitBtnText: {
    color: theme.colors.white,
    fontSize: 18,
    fontWeight: '600'
  },
  switchBtn: {
    alignItems: 'center',
    marginTop: theme.spacing.lg
  },
  switchBtnText: {
    color: theme.colors.primary,
    fontSize: 14
  },
});
