import React from 'react';
import {View, Text, TextInput, TouchableOpacity, StyleSheet} from 'react-native';
import {rotavatorModels, financeLabel, financeValues} from '../utils/deliveryChallanParity';

// Separate from the existing signatures, approval, and OTP UI.
export default function DeliveryChallanParityFields({
  form, onChange, editable = true, section,
}) {
  const branch = form.deliveryMode === 'Branch';
  const input = (key, label, keyboardType = 'default', maxLength) => (
    <View key={key} style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {editable ? (
        <TextInput
          accessibilityLabel={label}
          style={styles.input}
          value={form[key] || ''}
          onChangeText={value => onChange(key, value)}
          placeholder={label}
          placeholderTextColor="#627568"
          keyboardType={keyboardType}
          maxLength={maxLength}
        />
      ) : (
        <Text style={styles.input}>{form[key] || 'Not provided'}</Text>
      )}
    </View>
  );

  const choices = (key, label, options, value = form[key], select = option => onChange(key, option)) => (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {editable ? (
        <View style={styles.options}>
          {options.map(option => (
            <TouchableOpacity
              key={option}
              accessibilityRole="button"
              accessibilityState={{selected: value === option}}
              onPress={() => select(option)}
              style={[styles.choice, value === option && styles.selected]}>
              <Text style={value === option ? styles.selectedText : styles.choiceText}>
                {option}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : (
        <Text style={styles.input}>{value || 'Not provided'}</Text>
      )}
    </View>
  );

  if (section === 'finance') {
    const choice = form.hypothecationChoice;
    return <View>
      {choices('hypothecationChoice','Vehicle Hypothecation',['Yes','No'],choice,option=>{
        onChange('hypothecationChoice',option);
        if(option==='No') {onChange('hypothecation','Nil');onChange('hypothecationOther','');}
        else if(form.hypothecation==='Nil') onChange('hypothecation','');
      })}
      {choice==='Yes' && <>
        {choices('hypothecation','Finance Provider',['JKB','JDF','Other'],financeLabel(form.hypothecation),option=>{
          onChange('hypothecation',financeValues[option]);
          if(option!=='Other') onChange('hypothecationOther','');
        })}
        {form.hypothecation==='Other' && input('hypothecationOther','Finance Provider Name')}
      </>}
    </View>;
  }
  if (section === 'address') {
    return (
      <View>
        {input(branch ? 'branchDistrict' : 'deliveryDistrict', 'District')}
        {input(branch ? 'branchPin' : 'deliveryPin', 'PIN Code', 'number-pad', 6)}
        {input(branch ? 'branchState' : 'deliveryState', 'State')}
      </View>
    );
  }
  if (section === 'delivery') {
    return (
      <View style={styles.section}>
        <Text style={styles.heading}>Delivery &amp; Driver</Text>
        {input('deliveryDate', 'Delivery Date (YYYY-MM-DD)', 'default', 10)}
        {input('driverName', 'Driver Name')}
        {input('driverMobile', 'Driver Mobile No.', 'phone-pad', 10)}
      </View>
    );
  }
  if (section === 'tractor') {
    return input('registration', 'Registration No.');
  }
  return (
    <View style={styles.section}>
      <Text style={styles.heading}>Trolley and Implements</Text>
      {choices('withTrolley', 'Tractor with Trolley', ['Yes', 'No'])}
      {choices('withImplement', 'Tractor with Implement', ['Yes', 'No'])}
      {form.withImplement === 'Yes' && (
        <>
          {choices('implementType', 'Implement Type', ['GreenSystem Rotavator', 'Cultivator', 'Both'])}
          {['Cultivator','Both'].includes(form.implementType) && choices('cultivatorConfirmed','Cultivator Issued',['Yes'])}
          {['GreenSystem Rotavator', 'Both'].includes(form.implementType) && (
            <>
              {choices('rotavatorModel', 'Rotavator Model', rotavatorModels)}
              {editable && input('rotavatorModel', 'Rotavator Model (custom)')}
            </>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {marginTop: 12, marginBottom: 12, backgroundColor: '#FFFFFF', borderColor: '#DCE5DF', borderWidth: 1, borderRadius: 14, padding: 15},
  heading: {fontSize: 17, fontWeight: '600', color: '#17382A', marginBottom: 10},
  field: {marginBottom: 12},
  label: {fontSize: 13, fontWeight: '600', color: '#264A39', marginBottom: 5},
  input: {minHeight: 46, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: '#CBD9D0', borderRadius: 8, backgroundColor: '#fff', color: '#17382A'},
  options: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  choice: {borderWidth: 1, borderColor: '#CBD9D0', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: '#fff'},
  selected: {backgroundColor: '#176344', borderColor: '#176344'},
  choiceText: {color: '#264A39'},
  selectedText: {color: '#fff', fontWeight: '600'},
});
