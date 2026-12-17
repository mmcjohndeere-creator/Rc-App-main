import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {NavigationContainer} from '@react-navigation/native';
import LoginScreen from '../Screens/LoginScreen';
import Dashboard from '../Screens/Dashboard';
import SharedWorkspaceScreen from '../Screens/SharedWorkspaceScreen';
import Customerspage from '../Screens/Customerspage';
import Customerinternalpage from '../Screens/Customerinternalpage';
import ExpectedDeliveryPayment from '../Screens/ExpectedDeliveryPayment';
import Pdfpage from '../Screens/Pdfpage';
import Signup from '../Screens/Signup';
import Forgetpassword from '../Screens/Forgetpassword';
import Profile from '../Screens/Profile';
import Paymentmanagement from '../Screens/Paymentmanagement';
import Addcustomerpayment from '../Screens/Addcustomerpayment';
import Customerpaymentdetail from '../Screens/Customerpaymentdetails';
import Oldtractormanagement from '../Screens/Oldtractormanagement';
import Addoldtractor from '../Screens/Addoldtractor';
import Oldtractordetails from '../Screens/Oldtractordetails';
import Splash from '../Screens/Splash';

const Stack = createNativeStackNavigator();

function RootNavigation() {
  return (
    <NavigationContainer>
      <Stack.Navigator>
        <Stack.Screen
          name="Splash"
          component={Splash}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="LoginScreen"
          component={LoginScreen}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Dashboard"
          component={Dashboard}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="StockManagement"
          component={SharedWorkspaceScreen}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Rcpage"
          component={SharedWorkspaceScreen}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Customerspage"
          component={Customerspage}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Customerinternalpage"
          component={Customerinternalpage}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="PDIPage"
          component={SharedWorkspaceScreen}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="ExpectedDeliveryPayment"
          component={ExpectedDeliveryPayment}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Formstatus"
          component={SharedWorkspaceScreen}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Forminternalpage"
          component={SharedWorkspaceScreen}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Pdfpage"
          component={Pdfpage}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="DeliveryChallan"
          component={SharedWorkspaceScreen}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Signup"
          component={Signup}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Forgetpassword"
          component={Forgetpassword}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Profile"
          component={Profile}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Paymentmanagement"
          component={Paymentmanagement}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Addcustomerpayment"
          component={Addcustomerpayment}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Customerpaymentdetails"
          component={Customerpaymentdetail}
          options={{headerShown: false}}
        />

        <Stack.Screen
          name="Oldtractormanagement"
          component={Oldtractormanagement}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Addoldtractor"
          component={Addoldtractor}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Oldtractordetails"
          component={Oldtractordetails}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Formstatus1"
          component={SharedWorkspaceScreen}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Rcformscreen"
          component={SharedWorkspaceScreen}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Pdiformscreen"
          component={SharedWorkspaceScreen}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Dcformscreen"
          component={SharedWorkspaceScreen}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Rcinternalpage"
          component={SharedWorkspaceScreen}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Dcinternalpage"
          component={SharedWorkspaceScreen}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Pdiinternalpage"
          component={SharedWorkspaceScreen}
          options={{headerShown: false}}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default RootNavigation;
