import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const Dcformscreen = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [dcData, setDcData] = useState([]);
  const [filteredData, setFilteredData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [userId, setUserId] = useState('');

  const handleBack = () => navigation.goBack();

  useEffect(() => {
    const fetchUserIdAndData = async () => {
      try {
        const storedUserId = await AsyncStorage.getItem('userId');
        if (storedUserId) {
          setUserId(storedUserId);
          fetchDcData(storedUserId);
        } else {
          setLoading(false);
          Alert.alert('Error', 'User ID not found. Please login again.');
        }
      } catch (error) {
        console.log('Error fetching user ID:', error);
        setLoading(false);
        Alert.alert('Error', 'Failed to load user data.');
      }
    };

    fetchUserIdAndData();
  }, []);

  const fetchDcData = async (userId, isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const formData = new FormData();
      formData.append('user_id', userId);

      const config = {
        method: 'post',
        maxBodyLength: Infinity,
        url: 'https://makroomotors.com/makroo-panel/public/api/v1/delivery-records/get',
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        data: formData,
        timeout: 10000,
      };

      const response = await axios(config);
      
      if (response.data.status && response.data.delivery_challans) {
        setDcData(response.data.delivery_challans);
        setFilteredData(response.data.delivery_challans);
      } else {
        Alert.alert('Info', 'No Delivery Challan forms found.');
      }
    } catch (error) {
      console.log('API Error:', error);
      if (error.response) {
        Alert.alert('Error', error.response.data?.message || 'Failed to fetch data.');
      } else if (error.request) {
        Alert.alert('Network Error', 'Please check your internet connection.');
      } else {
        Alert.alert('Error', 'Something went wrong. Please try again.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    if (userId) {
      fetchDcData(userId, true);
    }
  };

  const handleSearch = (query) => {
    setSearchQuery(query);
    if (query.trim() === '') {
      setFilteredData(dcData);
    } else {
      const filtered = dcData.filter(item =>
        item.customer_name?.toLowerCase().includes(query.toLowerCase()) ||
        item.chassis_no?.toLowerCase().includes(query.toLowerCase()) ||
        item.select_date?.toLowerCase().includes(query.toLowerCase()) ||
        item.form_no?.toLowerCase().includes(query.toLowerCase()) ||
        item.tractor_model?.toLowerCase().includes(query.toLowerCase())
      );
      setFilteredData(filtered);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  };

  const formatCurrency = (amount) => {
    if (!amount) return '₹0';
    return `₹${parseFloat(amount).toLocaleString('en-IN')}`;
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'approved':
        return '#4CAF50';
      case 'rejected':
        return '#F44336';
      case 'pending':
        return '#2196F3';
      case 'edited':
        return '#FF9800';
      default:
        return '#2196F3';
    }
  };

  const getStatusText = (status) => {
    if (!status) return 'Pending';
    return status.charAt(0).toUpperCase() + status.slice(1);
  };

  const handleFormPress = async (formId, status) => {
    navigation.navigate('Dcinternalpage', { 
      formId,
      status
    });
  };

  if (loading) {
    return (
      <View style={[styles.loadingContainer, { paddingTop: insets.top }]}>
        <LinearGradient
          colors={['#102F26', '#176344']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.header}>
          <View style={styles.headerContent}>
            <TouchableOpacity onPress={handleBack} style={styles.backButton}>
              <Icon name="arrow-back" size={24} color="white" />
            </TouchableOpacity>
            <Text style={styles.screenTitle}>Delivery Challan Forms</Text>
            <View style={styles.placeholder} />
          </View>
        </LinearGradient>
        <View style={styles.loader}>
          <ActivityIndicator size="large" color="#7E5EA9" />
          <Text style={styles.loadingText}>Loading Delivery Challans...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <LinearGradient
        colors={['#102F26', '#176344']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.header}>
        <View style={styles.headerContent}>
          <TouchableOpacity onPress={handleBack} style={styles.backButton}>
            <Icon name="arrow-back" size={24} color="white" />
          </TouchableOpacity>
          <Text style={styles.screenTitle}>Delivery Challan Forms</Text>
          <View style={styles.placeholder} />
        </View>
      </LinearGradient>

      <ScrollView 
        style={styles.container} 
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#102F26']}
            tintColor="#7E5EA9"
          />
        }
      >
        <View style={styles.searchContainer}>
          <View style={styles.searchBox}>
            <Icon name="search" size={20} color="#666" style={styles.searchIcon} />
            <TextInput
              placeholder="Customer Name\Chassis No.\Date"
              placeholderTextColor="#999"
              style={styles.searchInput}
              value={searchQuery}
              onChangeText={handleSearch}
            />
            {searchQuery !== '' && (
              <TouchableOpacity onPress={() => handleSearch('')} style={styles.clearButton}>
                <Icon name="close" size={18} color="#666" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        <View style={styles.resultsContainer}>
          <Text style={styles.resultsText}>
            {filteredData.length} Delivery Challan{filteredData.length !== 1 ? 's' : ''} found
          </Text>
          <TouchableOpacity onPress={onRefresh} style={styles.refreshButton}>
            <Icon name="refresh" size={20} color="#7E5EA9" />
          </TouchableOpacity>
        </View>

        {filteredData.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Icon name="local-shipping" size={60} color="#ccc" />
            <Text style={styles.emptyText}>
              {searchQuery ? 'No matching delivery challans found' : 'No delivery challans available'}
            </Text>
            {searchQuery ? (
              <TouchableOpacity onPress={() => handleSearch('')} style={styles.clearSearchButton}>
                <Text style={styles.clearSearchText}>Clear Search</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={onRefresh} style={styles.refreshActionButton}>
                <Text style={styles.refreshActionText}>Refresh</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          filteredData.map((item) => (
            <TouchableOpacity 
              key={item.id} 
              style={styles.formCard}
              onPress={() => handleFormPress(item.id, item.status)}
            >
              <View style={styles.formHeader}>
                <View style={styles.formNumberContainer}>
                  {/* <Text style={styles.formNumber}>{item.form_no}</Text> */}
                  <Text style={styles.formDate}>{formatDate(item.select_date)}</Text>
                </View>
                <View style={[
                  styles.statusBadge,
                  { backgroundColor: getStatusColor(item.status) }
                ]}>
                  <Text style={styles.statusText}>
                    {getStatusText(item.status)}
                  </Text>
                </View>
              </View>
              
              <View style={styles.formDetails}>
                <View style={styles.detailRow}>
                  <Icon name="person" size={16} color="#666" />
                  <Text style={styles.detailLabel}>Customer: </Text>
                  <Text style={styles.detailValue} numberOfLines={1}>
                    {item.customer_name || 'N/A'}
                  </Text>
                </View>
                
                <View style={styles.detailRow}>
                  <Icon name="fingerprint" size={16} color="#666" />
                  <Text style={styles.detailLabel}>Chassis No: </Text>
                  <Text style={styles.detailValue} numberOfLines={1}>
                    {item.chassis_no || 'N/A'}
                  </Text>
                </View>

                <View style={styles.detailRow}>
                  <Icon name="build" size={16} color="#666" />
                  <Text style={styles.detailLabel}>Engine No: </Text>
                  <Text style={styles.detailValue} numberOfLines={1}>
                    {item.engine_no || 'N/A'}
                  </Text>
                </View>
                
                <View style={styles.detailRow}>
                  <Icon name="directions-car" size={16} color="#666" />
                  <Text style={styles.detailLabel}>Model: </Text>
                  <Text style={styles.detailValue} numberOfLines={1}>
                    {item.tractor_model || 'N/A'}
                  </Text>
                </View>

                <View style={styles.detailRow}>
                  <Icon name="payments" size={16} color="#666" />
                  <Text style={styles.detailLabel}>Deal Price: </Text>
                  <Text style={[styles.detailValue, styles.priceText]} numberOfLines={1}>
                    {formatCurrency(item.deal_price)}
                  </Text>
                </View>

                <View style={styles.detailRow}>
                  <Icon name="local-shipping" size={16} color="#666" />
                  <Text style={styles.detailLabel}>Delivery Mode: </Text>
                  <Text style={styles.detailValue} numberOfLines={1}>
                    {item.delivery_mode === 'Self Pickup' ? 'Customer Delivery' : item.delivery_mode === 'Branch' ? 'Branch Delivery' : item.delivery_mode || 'N/A'}
                  </Text>
                </View>
              </View>
              
              <View style={styles.formFooter}>
                <Text style={styles.footerText}>Tap to view details</Text>
                <View style={styles.footerRight}>
                  <Text style={styles.employeeText}>
                    {item.challan_created_by ? `By: ${item.challan_created_by}` : ''}
                  </Text>
                  <Icon name="chevron-right" size={16} color="#7E5EA9" />
                </View>
              </View>
            </TouchableOpacity>
          ))
        )}

        {filteredData.length > 0 && (
          <View style={styles.listFooter}>
            <Text style={styles.listFooterText}>
              {filteredData.length === dcData.length 
                ? 'All forms loaded' 
                : `${filteredData.length} of ${dcData.length} forms shown`}
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F6F4',
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 20,
  },
  header: {
    paddingVertical: 15,
    paddingHorizontal: 20,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    padding: 5,
  },
  screenTitle: {
    fontSize: 20,
    fontFamily: 'Inter_28pt-SemiBold',
    color: 'white',
    textAlign: 'center',
    flex: 1,
  },
  placeholder: {
    width: 24,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#F3F6F4',
  },
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
    fontFamily: 'Inter_28pt-Regular',
  },
  searchContainer: {
    padding: 15,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f8f8',
    borderRadius: 10,
    paddingHorizontal: 15,
    height: 50,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#666',
    fontFamily: 'Inter_28pt-Regular',
  },
  clearButton: {
    padding: 5,
  },
  resultsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    paddingBottom: 5,
  },
  resultsText: {
    fontSize: 14,
    color: '#666',
    fontFamily: 'Inter_28pt-Medium',
  },
  refreshButton: {
    padding: 5,
  },
  formCard: {
    backgroundColor: 'white',
    marginHorizontal: 15,
    marginVertical: 8,
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderLeftWidth: 4,
    borderLeftColor: '#FF6B35',
  },
  formHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  formNumberContainer: {
    flex: 1,
  },
  formNumber: {
    fontSize: 16,
    fontFamily: 'Inter_28pt-SemiBold',
    color: '#333',
    marginBottom: 4,
  },
  formDate: {
    fontSize: 12,
    color: '#666',
    fontFamily: 'Inter_28pt-Regular',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginLeft: 10,
  },
  statusText: {
    fontSize: 12,
    fontFamily: 'Inter_28pt-Medium',
    color: 'white',
  },
  formDetails: {
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  detailLabel: {
    fontSize: 14,
    fontFamily: 'Inter_28pt-Medium',
    color: '#666',
    marginLeft: 6,
    width: 100,
  },
  detailValue: {
    fontSize: 14,
    fontFamily: 'Inter_28pt-Regular',
    color: '#333',
    flex: 1,
  },
  priceText: {
    fontFamily: 'Inter_28pt-SemiBold',
    color: '#4CAF50',
  },
  formFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    paddingTop: 12,
  },
  footerText: {
    fontSize: 12,
    fontFamily: 'Inter_28pt-Regular',
    color: '#FF6B35',
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  employeeText: {
    fontSize: 11,
    color: '#999',
    marginRight: 8,
    fontStyle: 'italic',
    fontFamily: 'Inter_28pt-Regular',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  emptyText: {
    fontSize: 16,
    fontFamily: 'Inter_28pt-Medium',
    color: '#999',
    marginTop: 10,
    textAlign: 'center',
    lineHeight: 22,
  },
  clearSearchButton: {
    marginTop: 15,
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#FF6B35',
    borderRadius: 6,
  },
  clearSearchText: {
    color: 'white',
    fontSize: 14,
    fontFamily: 'Inter_28pt-Medium',
  },
  refreshActionButton: {
    marginTop: 15,
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#176344',
    borderRadius: 6,
  },
  refreshActionText: {
    color: 'white',
    fontSize: 14,
    fontFamily: 'Inter_28pt-Medium',
  },
  listFooter: {
    padding: 15,
    alignItems: 'center',
  },
  listFooterText: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
    fontFamily: 'Inter_28pt-Regular',
  },
});

export default Dcformscreen;
