import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  StatusBar,
  Alert,
  ActivityIndicator,
  ScrollView,
  Image,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const LoginScreen = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [loading, setLoading] = useState(false);

  // Function to save user data to AsyncStorage
  const saveUserData = async (userData) => {
    try {
      await AsyncStorage.setItem('userId', userData.id.toString());
      await AsyncStorage.setItem('userData', JSON.stringify(userData));
      console.log('User data saved successfully');
    } catch (error) {
      console.log('Error saving user data:', error);
    }
  };

  const handleLogin = async () => {
    // Reset errors
    setEmailError('');
    setPasswordError('');

    let isValid = true;

    if (!email.trim()) {
      setEmailError('Kindly fill the Email/Phone');
      isValid = false;
    }

    if (!password.trim()) {
      setPasswordError('Kindly fill the Password');
      isValid = false;
    }

    if (!isValid) return;

    setLoading(true);

    try {
      // Create FormData
      const formData = new FormData();
      formData.append('email_phone', email.trim());
      formData.append('password', password.trim());

      // API configuration
      const config = {
        method: 'post',
        url: 'https://makroomotors.com/makroo-panel/public/api/v1/auth/login',
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        data: formData,
        timeout: 10000, // 10 seconds timeout
      };

      // Make API call
      const response = await axios(config);

      // Handle successful login
      console.log('Login Response:', response.data);
      
      // Check for successful login based on common API response patterns
      if (response.data.success || response.data.token || response.data.user) {
        // Save user data to AsyncStorage
        if (response.data.user) {
          await saveUserData(response.data.user);
        }
        
        // Navigate to Dashboard on successful login
        Alert.alert('Success', 'Login successful!');
        navigation.replace("Dashboard");
      } else {
        // Handle API error response
        const errorMessage = response.data.message || response.data.error || 'Invalid credentials';
        Alert.alert('Login Failed', errorMessage);
      }
    } catch (error) {
      // Handle network or server errors
      console.log('Login Error:', error);
      
      if (error.response) {
        // Server responded with error status
        const errorMessage = error.response.data?.message || error.response.data?.error || 'Login failed. Please try again.';
        Alert.alert('Login Failed', errorMessage);
      } else if (error.request) {
        // Network error
        Alert.alert('Network Error', 'Please check your internet connection and try again.');
      } else {
        // Other errors
        Alert.alert('Error', 'Something went wrong. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  // Functions to reset errors when user types
  const handleEmailChange = (text) => {
    setEmail(text);
    if (emailError) setEmailError('');
  };

  const handlePasswordChange = (text) => {
    setPassword(text);
    if (passwordError) setPasswordError('');
  };

  return (
    <View style={[styles.container,{ paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      <StatusBar backgroundColor="#102F26" barStyle="light-content" />
      <LinearGradient
        colors={['#102F26', '#216B4D']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.titleContainer}>
        <Image source={require('../Asset/Images/MacrooLogo.jpeg')} resizeMode="contain" style={styles.logo}/>
        <Text style={styles.title}>Makroo Motors</Text>
        <Text style={styles.brandSub}>Employee workspace</Text>
      </LinearGradient>

      <View style={styles.panel}>
      <Text style={styles.subtitle}>Sign in</Text>

      <Text style={styles.label}>Email / Phone</Text>
      <View style={styles.inputContainer}>
        <View style={[styles.inputBox, emailError ? styles.inputError : null]}>
          <TextInput
            placeholder="Email/Phone"
            placeholderTextColor="#75857B"
            style={styles.inputText}
            value={email}
            onChangeText={handleEmailChange}
            editable={!loading}
            autoCapitalize="none"
            keyboardType="email-address"
          />
        </View>
        {emailError ? <Text style={styles.errorText}>{emailError}</Text> : null}
      </View>

      <Text style={styles.label}>Password</Text>
      <View style={styles.inputContainer}>
        <View style={[styles.inputBox, passwordError ? styles.inputError : null]}>
          <TextInput
            placeholder="Password"
            placeholderTextColor="#75857B"
            style={styles.inputText}
            secureTextEntry
            value={password}
            onChangeText={handlePasswordChange}
            editable={!loading}
            autoCapitalize="none"
          />
        </View>
        {passwordError ? (
          <Text style={styles.errorText}>{passwordError}</Text>
        ) : null}
      </View>

      {/* Forgot Password */}
      <TouchableOpacity disabled={loading} onPress={() => navigation.replace("Forgetpassword")}>
        <Text style={[styles.forgotPassword, loading && styles.disabledText]}>
          Forgot Password?
        </Text>
      </TouchableOpacity>

      {/* Login Button */}
      <TouchableOpacity 
        style={[styles.loginButton, loading && styles.disabledButton]} 
        onPress={handleLogin}
        disabled={loading}
      >
        <LinearGradient
          colors={['#102F26', '#216B4D']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.gradientButton}>
          {loading ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.loginText}>Sign in</Text>
          )}
        </LinearGradient>
      </TouchableOpacity>

      {/* Sign Up Section */}
      <View style={styles.signupContainer}>
        <Text style={styles.signupText}>Don't have an account? </Text>
        <TouchableOpacity disabled={loading} onPress={() => navigation.replace("Signup")}>
          <Text style={[styles.signupLink, loading && styles.disabledText]}>
            Sign Up
          </Text>
        </TouchableOpacity>
      </View>
      </View>
      <Text style={styles.footer}>App Developed And Managed By Umar Farooq Chesti</Text>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container:{flex:1,backgroundColor:'#102F26'},
  content:{flexGrow:1,backgroundColor:'#F0F4F2',paddingBottom:18},
  titleContainer:{alignItems:'center',justifyContent:'center',paddingHorizontal:24,paddingTop:30,paddingBottom:38,borderBottomWidth:3,borderBottomColor:'#E6B94C'},
  logo:{width:76,height:76,backgroundColor:'#FFFFFF',borderRadius:17,marginBottom:15},
  title:{fontSize:28,fontWeight:'800',color:'#FFF',textAlign:'center'},
  brandSub:{fontSize:14,color:'#D0E4D8',marginTop:6},
  panel:{backgroundColor:'#FFF',marginHorizontal:20,marginTop:22,padding:22,borderRadius:20,borderWidth:1,borderColor:'#DCE5DF',elevation:2},
  subtitle:{fontSize:24,fontWeight:'800',color:'#15372A',marginBottom:24},
  label:{fontSize:13,fontWeight:'600',color:'#314E40',marginBottom:7},
  inputContainer:{marginBottom:15},
  inputBox:{width:'100%',minHeight:52,borderWidth:1,borderColor:'#C6D5CC',borderRadius:10,justifyContent:'center',paddingHorizontal:13,backgroundColor:'#F9FBFA'},
  inputError:{borderColor:'#AD3430',borderWidth:1.5},
  inputText:{color:'#17382B',fontSize:16},
  errorText:{color:'#AD3430',fontSize:12,marginTop:5},
  forgotPassword:{alignSelf:'flex-end',marginBottom:21,color:'#176344',fontSize:14,fontWeight:'600'},
  loginButton:{width:'100%',height:52,borderRadius:11,overflow:'hidden',marginBottom:20},
  gradientButton:{width:'100%',height:'100%',justifyContent:'center',alignItems:'center'},
  loginText:{color:'#fff',fontSize:16,fontWeight:'700'},
  signupContainer:{flexDirection:'row',justifyContent:'center',alignItems:'center',flexWrap:'wrap'},
  signupText:{color:'#526759',fontSize:14},
  signupLink:{color:'#176344',fontSize:14,fontWeight:'700'},
  disabledButton:{opacity:.6},
  disabledText:{opacity:.6},
  footer:{marginTop:'auto',paddingTop:26,paddingHorizontal:24,textAlign:'center',fontSize:11,lineHeight:17,color:'#526759',fontWeight:'600'},
});
export default LoginScreen;
