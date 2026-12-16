import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {NavigationContainer} from '@react-navigation/native';
import LoginScreen from '../Screens/LoginScreen';
import Dashboard from '../Screens/Dashboard';
import Rcpage from '../Screens/Rcpage';
import Customerspage from '../Screens/Customerspage';
import Customerinternalpage from '../Screens/Customerinternalpage';
import PDIPage from '../Screens/PDIPage';
import ExpectedDeliveryPayment from '../Screens/ExpectedDeliveryPayment';
import Formstatus from '../Screens/Formstatus';
import Forminternalpage from '../Screens/Forminternalpage';
import Pdfpage from '../Screens/Pdfpage';
import DeliveryChallan from '../Screens/DeliveryChallan';
import Signup from '../Screens/Signup';
import Forgetpassword from '../Screens/Forgetpassword';
import Profile from '../Screens/Profile';
import Paymentmanagement from '../Screens/Paymentmanagement';
import Addcustomerpayment from '../Screens/Addcustomerpayment';
import Customerpaymentdetail from '../Screens/Customerpaymentdetails';
import Oldtractormanagement from '../Screens/Oldtractormanagement';
import Addoldtractor from '../Screens/Addoldtractor';
import Oldtractordetails from '../Screens/Oldtractordetails';
import Formstatus1 from '../Screens/Formstatus1';
import Rcformscreen from '../Screens/Rcformscreen';
import Pdiformscreen from '../Screens/Pdiformscreen';
import Dcformscreen from '../Screens/Dcformscreen';
import Rcinternalpage from '../Screens/Rcinternalpage';
import Dcinternalpage from '../Screens/Dcinternalpage';
import Pdiinternalpage from '../Screens/Pdiinternalpage';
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
          name="Rcpage"
          component={Rcpage}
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
          component={PDIPage}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="ExpectedDeliveryPayment"
          component={ExpectedDeliveryPayment}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Formstatus"
          component={Formstatus}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Forminternalpage"
          component={Forminternalpage}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Pdfpage"
          component={Pdfpage}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="DeliveryChallan"
          component={DeliveryChallan}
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
          component={Formstatus1}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Rcformscreen"
          component={Rcformscreen}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Pdiformscreen"
          component={Pdiformscreen}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Dcformscreen"
          component={Dcformscreen}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Rcinternalpage"
          component={Rcinternalpage}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Dcinternalpage"
          component={Dcinternalpage}
          options={{headerShown: false}}
        />
        <Stack.Screen
          name="Pdiinternalpage"
          component={Pdiinternalpage}
          options={{headerShown: false}}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default RootNavigation;
