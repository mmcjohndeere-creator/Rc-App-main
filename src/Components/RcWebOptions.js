import React, {useState, useEffect} from 'react';
import {View, Text, TouchableOpacity, TextInput, StyleSheet, Alert, Modal, FlatList, ActivityIndicator} from 'react-native';
import axios from 'axios';
import {approvedChallans, rcFromChallan} from '../utils/rcWebOptions';

const BASE='https://makroomotors.com/makroo-panel/public/api/v1';
export default function RcWebOptions({form,onChange,editable,userId,onLink,canLink,section}) {
  const [open,setOpen]=useState(false);
  const [records,setRecords]=useState([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [query,setQuery]=useState('');
  const [choosing,setChoosing]=useState(false);
  useEffect(()=>{
    if(!open||!canLink||!userId) return;
    let active=true;
    setBusy(true);setError('');
    const body=new FormData();body.append('user_id',userId);
    axios.post(BASE+'/delivery-records/get',body,{headers:{'Content-Type':'multipart/form-data'},timeout:10000})
      .then(response=>{if(active) {
        if(!response.data?.status || !Array.isArray(response.data.delivery_challans)) throw new Error('Unable to load approved challans.');
        setRecords(approvedChallans(response.data.delivery_challans));
      }})
      .catch(()=>{if(active)setError('Unable to load approved Delivery Challans. Close and retry.');})
      .finally(()=>{if(active)setBusy(false);});
    return ()=>{active=false;};
  },[open,canLink,userId]);
  useEffect(()=>{if(!canLink)setOpen(false);},[canLink]);
  const choose=async record=>{
    if(!canLink||choosing)return;
    setChoosing(true);
    try {
      const body=new FormData();body.append('id',String(record.id));
      const response=await axios.post(BASE+'/delivery-challan/form/get',body,{headers:{'Content-Type':'multipart/form-data'},timeout:10000});
      if(!response.data?.status||!response.data?.data)throw new Error('Could not retrieve the challan.');
      const detail=response.data.data;
      // Validate detail, not just the list status. Never change verification state.
      const linked=rcFromChallan({...record,...detail,status:detail.status});
      onLink(linked,detail.hypothecation_other||'');
      setOpen(false);
    } catch(e){Alert.alert('Delivered Customer',e.message||'Unable to select this challan.');}
    finally{setChoosing(false);}
  };
  const input=(key,label,maxLength,locked=false)=>(
    <View style={styles.field}><Text style={styles.label}>{label}</Text>
      {editable&&!locked?<TextInput style={styles.input} accessibilityLabel={label} value={form[key]||''} onChangeText={v=>onChange(key,v)} placeholder={label} placeholderTextColor="#627568" maxLength={maxLength}/>:
        <Text style={styles.input}>{form[key]||'Not provided'}</Text>}
    </View>
  );
  if(section==='dates') return <View>{input('manufactureMonth','Year of Manufacture (YYYY-MM)',7,!!form.deliveredChallan)}{input('deliveryDate','Delivery Date (YYYY-MM-DD)',10)}</View>;
  return <View style={styles.field}>
    <Text style={styles.label}>Delivered Customer</Text>
    {canLink ? <TouchableOpacity accessibilityRole="button" style={styles.input} onPress={()=>{setQuery('');setOpen(true);}}>
      <Text style={styles.label}>{form.deliveredChallan ? form.customerName+' — '+form.deliveredChallan:'Select delivered customer'}</Text>
    </TouchableOpacity> : <Text style={styles.input}>{form.deliveredChallan||'Not linked'}</Text>}
    <Modal visible={open} onRequestClose={()=>{if(!choosing)setOpen(false);}} animationType="slide">
      <View style={styles.modal}>
        <Text style={styles.heading}>Approved Delivery Challans</Text>
        <TouchableOpacity disabled={choosing} onPress={()=>setOpen(false)} style={styles.input}><Text>Close</Text></TouchableOpacity>
        <TextInput accessibilityLabel="Search approved challans" style={styles.input} value={query} onChangeText={setQuery} placeholder="Search customer, chassis or form no." placeholderTextColor="#627568"/>
        {busy||choosing?<ActivityIndicator/>:error?<Text>{error}</Text>:
        <FlatList data={records.filter(r=>[r.customer_name,r.chassis_no,r.form_no].some(v=>String(v||'').toLowerCase().includes(query.toLowerCase())))} keyExtractor={r=>String(r.id)} ListEmptyComponent={<Text>No approved Delivery Challans found.</Text>} renderItem={({item})=><TouchableOpacity style={styles.input} onPress={()=>choose(item)}><Text style={styles.label}>{item.customer_name||'Customer'}</Text><Text>{item.chassis_no} · {item.form_no}</Text></TouchableOpacity>}/>}
      </View>
    </Modal>
  </View>;
}
const styles=StyleSheet.create({field:{marginBottom:12},label:{color:'#264A39',fontSize:14,fontWeight:'600',marginBottom:6},input:{borderWidth:1,borderColor:'#CBD9D0',borderRadius:8,minHeight:46,padding:12,color:'#17382A',backgroundColor:'#fff',marginBottom:6},modal:{flex:1,padding:16,paddingTop:40,backgroundColor:'#fff'},heading:{fontSize:18,fontWeight:'600',color:'#17382A',marginBottom:12}});
