import React, {useEffect,useState} from 'react';
import {View,Text,TextInput,TouchableOpacity,StyleSheet} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Read the existing signed-in employee, without performing a new login.
export default function EntryByField({value,onChange,editable=true}){
  const [employee,setEmployee]=useState('');
  const [other,setOther]=useState(false);
  useEffect(()=>{
    let active=true;
    AsyncStorage.getItem('userData').then(stored=>{
      if(!active||!stored)return;
      try {const data=JSON.parse(stored);const name=data.name||data.full_name||[data.first_name,data.last_name].filter(Boolean).join(' ');if(name)setEmployee(String(name));}catch{}
    }).catch(()=>{});
    return()=>{active=false;};
  },[]);
  const custom=other || (!!value && value!==employee);
  return <View style={styles.field}><Text style={styles.label}>Entry By</Text>
    {!editable?<Text style={styles.input}>{value||'Not provided'}</Text>:<>
      <View style={styles.options}>
        {!!employee&&<TouchableOpacity accessibilityRole="button" accessibilityState={{selected:!custom&&value===employee}} onPress={()=>{setOther(false);onChange(employee);}} style={[styles.input,!custom&&value===employee&&styles.selected]}><Text style={styles.label}>{employee}</Text></TouchableOpacity>}
        <TouchableOpacity accessibilityRole="button" accessibilityState={{selected:custom}} onPress={()=>{setOther(true);if(value===employee)onChange('');}} style={[styles.input,custom&&styles.selected]}><Text style={styles.label}>Other</Text></TouchableOpacity>
      </View>
      {(custom||!employee)&&<TextInput accessibilityLabel="Employee Name" style={styles.input} placeholder="Employee Name" placeholderTextColor="#627568" value={value||''} onChangeText={onChange}/>}
    </>}
  </View>;
}
const styles=StyleSheet.create({field:{marginBottom:12},label:{fontSize:14,fontWeight:'600',color:'#264A39',marginBottom:5},options:{flexDirection:'row',flexWrap:'wrap',gap:8},input:{borderWidth:1,borderColor:'#CBD9D0',borderRadius:8,padding:12,color:'#17382A',backgroundColor:'#fff',marginBottom:6},selected:{backgroundColor:'#E6F0E9',borderColor:'#176344'}});
