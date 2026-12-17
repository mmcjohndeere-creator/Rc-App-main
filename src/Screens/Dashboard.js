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
const Dashboard = ({navigation,route}) => {
  const workspaceAccount = route?.params?.workspaceAccount === true;
  const insets = useSafeAreaInsets();

  const handleLogout = (legacy = false) => {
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
                routes: [{name: 'LoginScreen',params:{legacy:legacy === true}}],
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
    {id:'stock', title:'Stock Management', subtitle:'Live inventory, reports and stock approvals', icon:'inventory', navigation:'StockManagement'},
    {id:'rc', title:'RC Delivery', subtitle:'Registration certificate and number plate', icon:'badge', navigation:'Rcpage'},
    {id:'dc', title:'Delivery Challan', subtitle:'Customer and branch delivery', icon:'local-shipping', navigation:'DeliveryChallan'},
    {id:'pdi', title:'PDI Inspection', subtitle:'Vehicle inspection and handover', icon:'fact-check', navigation:'PDIPage'},
    {id:'status', title:'Form Status', subtitle:'View and manage submitted forms', icon:'description', navigation:'Formstatus1'},
    {id:'pay', title:'Payment Management', subtitle:'Customer payment records', icon:'account-balance-wallet', navigation:'Paymentmanagement'},
    {id:'old', title:'Old Tractor Management', subtitle:'Previously owned tractor records', icon:'agriculture', navigation:'Oldtractormanagement'},
  ].filter(item => !workspaceAccount || !['pay','old'].includes(item.id));
  const renderMenuItem = ({item, index}) => (
    <View>
      {index === 0 && <Text style={styles.groupHeading}>Inventory</Text>}
      {index === 1 && <Text style={styles.groupHeading}>Delivery operations</Text>}
      {index === 4 && <Text style={styles.groupHeading}>Management</Text>}
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={item.title}
        activeOpacity={0.75} onPress={() => navigation.navigate(item.navigation)} style={[styles.menuBox,item.id === 'stock' && styles.stockBox]}>
        <View style={[styles.menuIcon,item.id === 'stock' && styles.stockIcon]}><Icon name={item.icon} size={26} color={item.id === 'stock' ? '#F3D480' : '#176344'}/></View>
        <View style={styles.menuDetails}>
          <Text style={[styles.menuText,item.id === 'stock' && styles.stockText]}>{item.title}</Text>
          <Text style={[styles.menuSubtitle,item.id === 'stock' && styles.stockSubtitle]}>{item.subtitle}</Text>
        </View>
        <Icon name="chevron-right" size={24} color={item.id === 'stock' ? '#F3D480' : '#64766c'}/>
      </TouchableOpacity>
    </View>
  );
  return (
    <View style={[styles.container,{paddingTop:insets.top,paddingBottom:insets.bottom}]}>
      <StatusBar backgroundColor="#102F26" barStyle="light-content"/>
      <View style={styles.header}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Profile" onPress={()=>workspaceAccount ? NativeModules.MakrooWorkspace.open('home').catch(()=>Alert.alert('Error','Could not open employee workspace.')) : navigation.navigate('Profile')}>
          <Image source={require('../Asset/Images/MacrooLogo.jpeg')} style={styles.headerImage} resizeMode="contain"/>
        </TouchableOpacity>
        <View style={styles.headerTitleBlock}>
          <Text numberOfLines={1} style={styles.companyName}>Makroo Motor Corporation</Text>
          <Text style={styles.headerText}>Operations</Text>
        </View>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Log out" style={styles.iconButton} onPress={()=>handleLogout()}>
          <Icon name="logout" size={23} color="#fff"/>
        </TouchableOpacity>
      </View>
      <FlatList data={menuItems} renderItem={renderMenuItem}
        keyExtractor={item=>item.id} contentContainerStyle={styles.menuContainer}
        showsVerticalScrollIndicator={false}
        ListFooterComponent={<View style={styles.footer}>{workspaceAccount && <TouchableOpacity onPress={()=>handleLogout(true)} style={styles.legacyLink}><Text style={styles.legacyLinkText}>Separate Makroo-panel login (Payments / Old Tractors)</Text></TouchableOpacity>}<View style={styles.footerLine}/><Text style={styles.footerText}>App Developed And Managed By Umar Farooq Chesti</Text></View>}/>
    </View>
  );
};
const styles=StyleSheet.create({
  container:{flex:1,backgroundColor:'#F0F4F2'},
  header:{backgroundColor:'#102F26',flexDirection:'row',alignItems:'center',paddingVertical:20,paddingHorizontal:18,gap:12,borderBottomWidth:3,borderBottomColor:'#E6B94C'},
  headerImage:{height:52,width:52,borderRadius:12,backgroundColor:'#fff',borderColor:'#d5e2d8',borderWidth:1},
  headerTitleBlock:{flex:1},
  companyName:{fontSize:12,color:'#CEDFD5',fontWeight:'500'},
  headerText:{fontSize:25,fontWeight:'800',color:'#FFFFFF',marginTop:3},
  iconButton:{height:44,width:44,borderRadius:12,backgroundColor:'#23483B',alignItems:'center',justifyContent:'center'},
  menuContainer:{paddingHorizontal:18,paddingTop:8,paddingBottom:24},
  groupHeading:{fontSize:14,fontWeight:'700',color:'#425A4E',marginTop:20,marginBottom:10},
  menuBox:{flexDirection:'row',alignItems:'center',gap:13,paddingHorizontal:16,paddingVertical:16,backgroundColor:'#FFFFFF',borderColor:'#DCE5DF',borderWidth:1,borderRadius:17,marginBottom:10,minHeight:85,elevation:1},
  stockBox:{backgroundColor:'#164A38',borderColor:'#164A38',paddingVertical:22,minHeight:102,elevation:3},
  menuIcon:{height:49,width:49,borderRadius:15,backgroundColor:'#E6F0E9',alignItems:'center',justifyContent:'center'},
  stockIcon:{backgroundColor:'#245D49'},
  menuDetails:{flex:1},
  menuText:{fontSize:16,fontWeight:'700',color:'#15372A'},
  stockText:{fontSize:19,color:'#FFFFFF'},
  menuSubtitle:{fontSize:12,color:'#56695E',marginTop:4,lineHeight:18},
  stockSubtitle:{color:'#D9E9DF'},
  legacyLink:{padding:13,borderRadius:10,borderWidth:1,borderColor:"#C6D5CC",marginBottom:16},
  legacyLinkText:{color:"#176344",fontWeight:"600",textAlign:"center",fontSize:13},
  footer:{marginTop:20,alignItems:'center',paddingHorizontal:9},
  footerLine:{height:2,width:40,backgroundColor:'#D4A73B',marginBottom:12,borderRadius:1},
  footerText:{fontSize:11,lineHeight:17,color:'#506558',textAlign:'center',fontWeight:'600'},
});
export default Dashboard;
