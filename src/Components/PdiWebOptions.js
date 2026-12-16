import React from 'react';
import {View, Text, TextInput, TouchableOpacity, Image, StyleSheet, Alert} from 'react-native';
import {launchImageLibrary} from 'react-native-image-picker';
import {groups, checks, resultOptions, photos, changeMode} from '../utils/pdiWebOptions';

export default function PdiWebOptions({form, onChange, setForm, editable, section}) {
  const input = (key, label, keyboardType = 'default', multiline = false) => (
    <View style={styles.field} key={key}>
      <Text style={styles.label}>{label}</Text>
      {editable ? <TextInput accessibilityLabel={label} style={[styles.input, multiline && styles.multiline]} value={String(form[key] ?? '')} onChangeText={v => onChange(key,v)} keyboardType={keyboardType} multiline={multiline} placeholder={label} placeholderTextColor="#627568"/> :
        <Text style={styles.input}>{form[key] || 'Not provided'}</Text>}
    </View>
  );
  const choices = (label, options, value, set) => (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {editable ? <View style={styles.options}>{options.map(option => (
        <TouchableOpacity key={option} accessibilityRole="button" accessibilityState={{selected:value===option}} onPress={()=>set(option)} style={[styles.option,value===option&&styles.selected]}>
          <Text style={value===option?styles.selectedText:styles.optionText}>{option}</Text>
        </TouchableOpacity>
      ))}</View> : <Text style={styles.input}>{value || 'Not recorded'}</Text>}
    </View>
  );
  const selectPhoto = async key => {
    try {
      const response = await launchImageLibrary({mediaType:'photo',selectionLimit:1,quality:0.8});
      if (response.didCancel) return;
      if (response.errorCode) throw new Error(response.errorMessage || 'Image selection failed');
      const asset = response.assets?.[0];
      if (asset?.uri) setForm(prev=>({...prev,inspection_photos:{...prev.inspection_photos,[key]:asset}}));
    } catch (error) { Alert.alert('Photo', error.message); }
  };
  if (section === 'delivery') return (
    <View style={styles.section}>
      <Text style={styles.heading}>Delivery status</Text>
      {choices('Delivery Status',['Branch Delivery','Customer Delivery'],form.delivery_status,v=>onChange('delivery_status',v))}
      {form.delivery_status==='Branch Delivery' && <>{input('branch_person','Branch Person Name')}{input('branch_mobile','Branch Person Mobile No.','phone-pad')}</>}
      {form.delivery_status==='Customer Delivery' && <>{input('delivery_customer_name','Customer Name')}{input('delivery_customer_contact','Customer Mobile No.','phone-pad')}</>}
    </View>
  );
  if (section === 'photos') return (
    <View style={styles.section}>
      <Text style={styles.heading}>Tyres, battery, chassis, engine and tractor photos</Text>
      {photos.map(([key,label])=>{
        const image=form.inspection_photos?.[key];
        // An existing relative server path is resolved only against the legacy app origin.
        const uri=image?.uri && (image.existing && !/^https?:\/\//i.test(image.uri)
          ? 'https://makroomotors.com/makroo-panel/public/'+image.uri.replace(/^\/+/, '') : image.uri);
        return <View key={key} style={styles.field}><Text style={styles.label}>{label}</Text>
          {uri ? <Image source={{uri}} style={styles.thumbnail} resizeMode="contain"/>:<Text style={styles.empty}>No photo selected</Text>}
          {editable && <TouchableOpacity style={styles.option} onPress={()=>selectPhoto(key)} accessibilityRole="button"><Text style={styles.optionText}>{uri?'Replace photo':'Select photo'}</Text></TouchableOpacity>}
        </View>;
      })}
    </View>
  );
  const remaining=checks.filter(([key])=>!form.inspection_checks?.[key]?.result).length;
  const selection=form.inspection_mode==='Selection Mode';
  return (
    <View style={styles.section}>
      <Text style={styles.heading}>Inspection details</Text>
      {choices('Vehicle PDI Status',['All Pass','Selection Mode'],form.inspection_mode,mode=>{
        if (mode===form.inspection_mode) return;
        if (mode==='All Pass') Alert.alert('Confirm All Pass','Mark all 25 inspection points as Pass?',[
          {text:'Cancel',style:'cancel'},{text:'Confirm',onPress:()=>setForm(prev=>changeMode(prev,mode))},
        ]);
        else setForm(prev=>changeMode(prev,mode));
      })}
      {input('engine_hours','Engine Hours','decimal-pad')}
      <Text style={styles.label}>{remaining} checks remaining</Text>
      {groups.map(([heading,items])=>(
        <View key={heading} style={styles.group}>
          <Text style={styles.heading}>{heading}</Text>
          {items.map(([key,label])=>{
            const item=form.inspection_checks?.[key]||{};
            const setCheck=(field,value)=>setForm(prev=>({...prev,inspection_checks:{...prev.inspection_checks,[key]:{...prev.inspection_checks?.[key],[field]:value,...(field==='result'&&value==='Pass'?{note:''}:{})}}}));
            return <View key={key}>
              {editable&&selection ? choices(label,resultOptions(key),item.result,v=>setCheck('result',v)) : <View style={styles.field}><Text style={styles.label}>{label}</Text><Text style={styles.input}>{item.result || 'Not recorded'}</Text></View>}
              {item.result&&item.result!=='Pass'&&item.result!=='N/A' && (
                editable&&selection ? <TextInput style={styles.input} accessibilityLabel={label+' remarks'} placeholder="Remarks" placeholderTextColor="#627568" value={item.note||''} onChangeText={v=>setCheck('note',v)}/> :
                item.note ? <Text style={styles.input}>{item.note}</Text> : null)}
            </View>;
          })}
        </View>
      ))}
      {input('findings','Findings / Remarks','default',true)}
      {input('corrective_action','Corrective Action / Follow-up','default',true)}
    </View>
  );
}
const styles=StyleSheet.create({
  section:{marginVertical:12,padding:15,backgroundColor:'#FFFFFF',borderColor:'#DCE5DF',borderWidth:1,borderRadius:14},group:{paddingVertical:12,borderTopWidth:1,borderColor:'#DCE5DF'},
  heading:{color:'#17382A',fontSize:17,fontWeight:'600',marginBottom:10},
  field:{marginBottom:12},label:{color:'#264A39',fontSize:14,fontWeight:'600',marginBottom:5},
  input:{minHeight:44,borderColor:'#CBD9D0',borderWidth:1,borderRadius:8,padding:10,color:'#17382A',backgroundColor:'#fff'},
  multiline:{minHeight:90,textAlignVertical:'top'},
  options:{flexDirection:'row',flexWrap:'wrap',gap:7},option:{borderWidth:1,borderColor:'#CBD9D0',borderRadius:8,padding:11,backgroundColor:'#fff'},
  selected:{backgroundColor:'#176344',borderColor:'#176344'},selectedText:{color:'#fff',fontWeight:'600'},optionText:{color:'#264A39'},
  empty:{color:'#666',marginVertical:6},thumbnail:{height:100,width:'100%',backgroundColor:'#f5f5f5',marginBottom:6},
});
