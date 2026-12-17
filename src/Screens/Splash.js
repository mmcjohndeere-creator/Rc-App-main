import React, {useEffect, useRef, useState} from 'react';
import {
  View,
  StyleSheet,
  Image,
  Animated,
  Dimensions,
  StatusBar,
  Easing,
  Text,
  ActivityIndicator,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const {width, height} = Dimensions.get('window');

const Splash = ({navigation}) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    // Start animation
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 1000,
        easing: Easing.ease,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 1200,
        easing: Easing.elastic(1.2),
        useNativeDriver: true,
      }),
    ]).start();

    // Check user data immediately
    checkUserDataAndNavigate();
  }, [fadeAnim, scaleAnim, navigation]);

  const checkUserDataAndNavigate = async () => {
    try {
      const userDataString = await AsyncStorage.getItem('userData');

      // Wait at least 1.5 seconds for animation to complete
      const minWaitTime = new Promise(resolve => setTimeout(resolve, 1500));

      let navigationTarget = 'LoginScreen';

      if (userDataString) {
        const userData = JSON.parse(userDataString);

        // Check if userData has valid content
        if (
          userData &&
          typeof userData === 'object' &&
          Object.keys(userData).length > 0 &&
          userData.id &&
          userData.email
        ) {
          // Add your specific checks here
          navigationTarget = 'Dashboard'; // or 'HomeScreen'
        }
      }

      // Wait for minimum time, then navigate
      await minWaitTime;
      setChecking(false);
      navigation.replace(navigationTarget);
    } catch (error) {
      console.error('Error checking user data:', error);
      setChecking(false);
      navigation.replace('LoginScreen');
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar
        backgroundColor="#102F26"
        barStyle="light-content"
        translucent={false}
      />

      <Animated.View
        style={[
          styles.content,
          {
            opacity: fadeAnim,
            transform: [{scale: scaleAnim}],
          },
        ]}>
        <Image
          source={require('../Asset/Images/MacrooLogo.jpeg')}
          style={styles.logo}
          resizeMode="contain"
        />

        <Animated.Text style={[styles.appName, {opacity: fadeAnim}]}>
          Makroo Motors
        </Animated.Text>

        <Animated.Text style={[styles.tagline, {opacity: fadeAnim}]}>
          John Deere Zindagi Ka Best Decision
        </Animated.Text>
      </Animated.View>

      {/* Checking status */}
      <View style={styles.statusContainer}>
        {checking ? (
          <>
            <ActivityIndicator size="small" color="#FFFFFF" />
            <Text style={styles.statusText}>Checking authentication...</Text>
          </>
        ) : (
          <Text style={styles.statusText}>Redirecting...</Text>
        )}
      </View>

      <Animated.Text style={[styles.footer, {opacity: fadeAnim}]}>
        App Developed And Managed By Umar Farooq Chesti
      </Animated.Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#102F26',
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: Math.min(width * 0.44, 180),
    height: Math.min(height * 0.25, 180),
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    marginBottom: 20,
  },
  appName: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginTop: 10,
    textAlign: 'center',
  },
  tagline: {
    fontSize: 16,
    color: '#E8D28F',
    marginTop: 8,
    opacity: 0.9,
    textAlign: 'center',
  },
  statusContainer: {
    marginTop: 30,
    alignItems: 'center',
  },
  statusText: {
    marginTop: 10,
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
    textAlign: 'center',
  },
  footer: {
    position: 'absolute',
    bottom: 30,
    paddingHorizontal: 20,
    fontWeight: '600',
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
    textAlign: 'center',
  },
});

export default Splash;
