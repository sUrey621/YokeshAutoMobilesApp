import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useAuth } from '@clerk/expo';
import { theme } from '../constants/theme';
import SignInFallback from './SignInFallback';
import CustomerProfileScreen from './CustomerProfileScreen';

export default function AccountScreen({ navigation }: any) {
  const { isSignedIn, isLoaded } = useAuth();

  if (!isLoaded) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (isSignedIn) {
    return <CustomerProfileScreen navigation={navigation} />;
  }

  return <SignInFallback navigation={navigation} />;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center'
  }
});
