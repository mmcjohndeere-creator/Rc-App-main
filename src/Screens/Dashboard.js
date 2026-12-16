import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Image,
  StatusBar,
  Alert,
  NativeModules
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';
const Dashboard = ({navigation}) => {
  const insets = useSafeAreaInsets();

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            try {
              // Do not leave the previous employee's shared Web App session
              // accessible after an Android account logs out.
              if (NativeModules.MakrooWorkspace) {
                await NativeModules.MakrooWorkspace.clearSession();
              }
              // Clear all user data from AsyncStorage
              await AsyncStorage.multiRemove([
                'userData',
                'userId',
              ]);

              // Navigate to Login screen
              navigation.reset({
                index: 0,
                routes: [{name: 'LoginScreen'}],
              });

              Alert.alert('Success', 'Logged out successfully');
            } catch (error) {
              console.error('Logout error:', error);
              Alert.alert('Error', 'Failed to logout. Please try again.');
            }
          },
        },
      ],
      {cancelable: true},
    );
  };

  const menuItems = [
    {id:'rc', title:'RC Delivery', subtitle:'Registration certificate and number plate', icon:'badge', navigation:'Rcpage'},
    {id:'dc', title:'Delivery Challan', subtitle:'Customer and branch delivery', icon:'local-shipping', navigation:'DeliveryChallan'},
    {id:'pdi', title:'PDI Inspection', subtitle:'Vehicle inspection and handover', icon:'fact-check', navigation:'PDIPage'},
    {id:'status', title:'Form Status', subtitle:'View and manage submitted forms', icon:'description', navigation:'Formstatus1'},
    {id:'pay', title:'Payment Management', subtitle:'Customer payment records', icon:'account-balance-wallet', navigation:'Paymentmanagement'},
    {id:'old', title:'Old Tractor Management', subtitle:'Previously owned tractor records', icon:'agriculture', navigation:'Oldtractormanagement'},
  ];
  const renderMenuItem = ({item, index}) => (
    <View>
      {index === 0 && <Text style={styles.groupHeading}>Delivery operations</Text>}
      {index === 3 && <Text style={styles.groupHeading}>Management</Text>}
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={item.title}
        activeOpacity={0.75} onPress={() => navigation.navigate(item.navigation)} style={styles.menuBox}>
        <View style={styles.menuIcon}><Icon name={item.icon} size={25} color="#176344"/></View>
        <View style={styles.menuDetails}>
          <Text style={styles.menuText}>{item.title}</Text>
          <Text style={styles.menuSubtitle}>{item.subtitle}</Text>
        </View>
        <Icon name="chevron-right" size={24} color="#64766c"/>
      </TouchableOpacity>
    </View>
  );
  return (
    <View style={[styles.container,{paddingTop:insets.top,paddingBottom:insets.bottom}]}>
      <StatusBar backgroundColor="#102F26" barStyle="light-content"/>
      <View style={styles.header}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Profile" onPress={()=>navigation.navigate('Profile')}>
          <Image source={require('../Asset/Images/profilerc.jpg')} style={styles.headerImage}/>
        </TouchableOpacity>
        <View style={styles.headerTitleBlock}>
          <Text numberOfLines={1} style={styles.companyName}>Makroo Motor Corporation</Text>
          <Text style={styles.headerText}>Dashboard</Text>
        </View>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Log out" style={styles.iconButton} onPress={handleLogout}>
          <Icon name="logout" size={23} color="#fff"/>
        </TouchableOpacity>
      </View>
      <FlatList data={menuItems} renderItem={renderMenuItem}
        keyExtractor={item=>item.id} contentContainerStyle={styles.menuContainer}
        showsVerticalScrollIndicator={false}/>
    </View>
  );
};
const styles=StyleSheet.create({
  container:{flex:1,backgroundColor:'#F3F6F4'},
  header:{backgroundColor:'#102F26',flexDirection:'row',alignItems:'center',paddingVertical:18,paddingHorizontal:18,gap:12,borderBottomWidth:3,borderBottomColor:'#E6B94C'},
  headerImage:{height:44,width:44,borderRadius:12,borderColor:'#d5e2d8',borderWidth:1},
  headerTitleBlock:{flex:1},
  companyName:{fontSize:12,color:'#C6DAD0',fontWeight:'500'},
  headerText:{fontSize:24,fontWeight:'700',color:'#FFFFFF',marginTop:2},
  iconButton:{height:44,width:44,borderRadius:12,backgroundColor:'#23483B',alignItems:'center',justifyContent:'center'},
  menuContainer:{padding:18,paddingBottom:28},
  groupHeading:{fontSize:13,fontWeight:'700',color:'#526759',marginTop:16,marginBottom:12,letterSpacing:.35},
  menuBox:{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:15,paddingVertical:16,backgroundColor:'#FFFFFF',borderColor:'#DCE5DF',borderWidth:1,borderRadius:14,marginBottom:10,minHeight:84},
  menuIcon:{height:48,width:48,borderRadius:12,backgroundColor:'#E6F0E9',alignItems:'center',justifyContent:'center'},
  menuDetails:{flex:1},
  menuText:{fontSize:16,fontWeight:'700',color:'#15372A'},
  menuSubtitle:{fontSize:12,color:'#607166',marginTop:4,lineHeight:17},
});
export default Dashboard;
