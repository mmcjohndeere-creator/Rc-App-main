import React, {useEffect, useState} from 'react';
import {ActivityIndicator, NativeModules, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

const destinations = {
  StockManagement: ['stock', 'Stock Management'],
  Rcpage: ['entry', 'RC Delivery'],
  Rcformscreen: ['entry', 'RC Delivery'],
  Rcinternalpage: ['entry', 'RC Delivery'],
  DeliveryChallan: ['challan', 'Delivery Challan'],
  Dcformscreen: ['challan', 'Delivery Challan'],
  Dcinternalpage: ['challan', 'Delivery Challan'],
  PDIPage: ['pdi', 'PDI Inspection'],
  Pdiformscreen: ['pdi', 'PDI Inspection'],
  Pdiinternalpage: ['pdi', 'PDI Inspection'],
  Formstatus1: ['status', 'Form Status'],
  Formstatus: ['status', 'Form Status'],
  Forminternalpage: ['status', 'Form Status'],
};

export default function SharedWorkspaceScreen({navigation, route}) {
  const insets = useSafeAreaInsets();
  const [error, setError] = useState('');
  const destination = destinations[route.name];
  const module = destination?.[0];
  const title = destination?.[1] || 'Delivery workspace';

  const launch = async () => {
    setError('');
    try {
      if (!module || !NativeModules.MakrooWorkspace) throw new Error('Shared workspace is unavailable.');
      await NativeModules.MakrooWorkspace.open(module);
      // This transition keeps the approved native dashboard immediately
      // beneath the portal, with no duplicate old form route on Back.
      if (navigation.canGoBack()) navigation.goBack();
      else navigation.replace('Dashboard');
    } catch (_) {
      setError('Could not open the secure Web App workspace. Return to the dashboard and try again.');
    }
  };
  useEffect(() => { void launch(); }, [module]); // launch once for the selected route

  return (
    <View style={[styles.container, {paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20}]}>
      <Text style={styles.title}>{title}</Text>
      {error ? <>
        <Text style={styles.message}>{error}</Text>
        <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={launch}>
          <Text style={styles.buttonText}>Try again</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={() => navigation.goBack()}>
          <Text style={styles.buttonText}>Return to dashboard</Text>
        </TouchableOpacity>
      </> : <>
        <ActivityIndicator size="large" color="#176344"/>
        <Text style={styles.message}>Opening secure Makroo Motors workspace…</Text>
      </>}
    </View>
  );
}
const styles = StyleSheet.create({
  container: {flex:1, backgroundColor:'#F3F6F4', justifyContent:'center', alignItems:'center', paddingHorizontal:24, gap:16},
  title: {fontSize:22, fontWeight:'700', color:'#15372A', textAlign:'center'},
  message: {color:'#526759', fontSize:15, lineHeight:22, textAlign:'center'},
  button: {padding:14, backgroundColor:'#176344', borderRadius:10, minWidth:170, alignItems:'center'},
  buttonText: {color:'#fff', fontWeight:'600'},
});
