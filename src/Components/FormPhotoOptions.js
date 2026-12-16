import React from 'react';
import {View,Text,Image,TouchableOpacity,Alert,StyleSheet} from 'react-native';
import {launchImageLibrary} from 'react-native-image-picker';

export function readFormPhotos(record, keys) {
  return Object.fromEntries(keys.map(key=>[key,typeof record?.[key]==='string'&&record[key]?{uri:record[key],existing:true}:null]));
}
export function appendFormPhotos(payload, form, keys) {
  for(const key of keys){
    const photo=form.webPhotos?.[key];
    if(photo?.uri&&!photo.existing)payload.append(key,{uri:photo.uri,type:photo.type||'image/jpeg',name:photo.fileName||key+'.jpg'});
  }
}
export default function FormPhotoOptions({form,setForm,fields,editable}){
  const choose=async key=>{
    try {
      const result=await launchImageLibrary({mediaType:'photo',selectionLimit:1,quality:0.8});
      if(result.didCancel)return;
      if(result.errorCode)throw new Error(result.errorMessage||'Image selection failed');
      if(result.assets?.[0]?.uri)setForm(prev=>({...prev,webPhotos:{...prev.webPhotos,[key]:result.assets[0]}}));
    } catch(e){Alert.alert('Photo',e.message);}
  };
  return <View>{fields.map(([key,label])=>{
    const photo=form.webPhotos?.[key];
    const uri=photo?.uri&&(photo.existing&&!/^https?:\/\//i.test(photo.uri)?'https://makroomotors.com/makroo-panel/public/'+photo.uri.replace(/^\/+/, ''):photo.uri);
    return <View style={styles.field} key={key}><Text style={styles.label}>{label}</Text>
      {uri?<Image style={styles.image} source={{uri}} resizeMode="contain"/>:<Text style={styles.empty}>No photo selected</Text>}
      {editable&&<TouchableOpacity accessibilityRole="button" onPress={()=>choose(key)} style={styles.button}><Text style={styles.label}>{uri?'Replace photo':'Select photo'}</Text></TouchableOpacity>}
    </View>;
  })}</View>;
}
const styles=StyleSheet.create({field:{marginBottom:12},label:{fontSize:14,fontWeight:'600',color:'#264A39'},empty:{color:'#666',paddingVertical:8},image:{width:'100%',height:120,backgroundColor:'#f5f5f5',marginVertical:6},button:{borderWidth:1,borderColor:'#CBD9D0',padding:12,borderRadius:8,backgroundColor:'#fff'}});
