//Let’s start by creating a new Node.js project:

mkdir mpesa-integration
cd mpesa-integration
npm init -y
npm install express axios dotenv

//create a .env file to store your API credentials:

CONSUMER_KEY=your_consumer_key_here
CONSUMER_SECRET=your_consumer_secret_here
BUSINESS_SHORT_CODE=174379  # Default sandbox shortcode
PASS_KEY=bfb279f9aa9bdbcf158e97dd71a467cd2e0c893059b10f78e6b72ada1ed2c919  # Default sandbox passkey
CALLBACK_URL=https://your-callback-url.com/api/mpesa/callback

//Timestamp Generation
//Every request to M-Pesa requires a timestamp in the format YYYYMMDDHHmmss. This timestamp serves two purposes:
//It becomes part of the password generation
//It helps Safaricom identify when the request was made (preventing replay attacks)
const getTimestamp = () => {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');

    return `${year}${month}${day}${hours}${minutes}${seconds}`;
};


// Password Generation
const getPassword = (timestamp) => {
    const shortCode = process.env.BUSINESS_SHORT_CODE;
    const passKey = process.env.PASS_KEY;
    const password = `${shortCode}${passKey}${timestamp}`;
    return Buffer.from(password).toString('base64');
};

//3. Access Token Generation
const getAccessToken = async () => {
    try {
        const url = 'https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials';
        const auth = Buffer.from(`${process.env.CONSUMER_KEY}:${process.env.CONSUMER_SECRET}`).toString('base64');

        const response = await axios.get(url, {
            headers: {
                'Authorization': `Basic ${auth}`,
            }
        });
        return response.data.access_token;
    } catch(error) {
        console.error('Error getting access token:', error);
        throw error;
    }
};

//Implementing the STK Push

router.post('/stk-push', async (req, res) => {
  try {
    const { phoneNumber, amount } = req.body;
    
    // Validate inputs
    if (!phoneNumber || !amount) {
      return res.status(400).json({ error: 'Phone number and amount are required' });
    }
    
    // Format phone number (remove leading 0 or +254)
    let formattedPhone = phoneNumber;
    if (phoneNumber.startsWith('0')) {
      formattedPhone = `254${phoneNumber.slice(1)}`;
    } else if (phoneNumber.startsWith('+254')) {
      formattedPhone = phoneNumber.slice(1);
    }
    
    // Get access token
    const accessToken = await getAccessToken();
    
    // Prepare STK Push request
    const timestamp = getTimestamp();
    const password = getPassword(timestamp);
    const shortCode = process.env.BUSINESS_SHORT_CODE;
    
    const url = 'https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest';
    const data = {
      BusinessShortCode: shortCode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: 'CustomerPayBillOnline',
      Amount: amount,
      PartyA: formattedPhone,
      PartyB: shortCode,
      PhoneNumber: formattedPhone,
      CallBackURL: process.env.CALLBACK_URL,
      AccountReference: 'Test Payment',
      TransactionDesc: 'Test Payment'
    };
    
    // Make STK Push request
    const response = await axios.post(url, data, {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      }
    });
    
    // Return response to client
    return res.json({
      success: true,
      message: 'STK Push initiated successfully',
      data: response.data
    });
  } catch (error) {
    console.error('Error initiating STK Push:', error.response?.data || error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to initiate STK Push',
      error: error.response?.data || error.message
    });
  }
});

//implemating callbacks

router.post('/callback', (req, res) => {
  console.log('STK Callback response:', JSON.stringify(req.body));
  
  // Extract info from callback
  const callbackData = req.body.Body.stkCallback;
  
  // Always respond to Safaricom with a success to acknowledge receipt
  res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
  
  // Process the callback data as needed for your application
  if (callbackData.ResultCode === 0) {
    // Payment successful
    const transactionDetails = callbackData.CallbackMetadata.Item;
    // Process the successful payment
    console.log('Payment successful');
    
    // In a real application, you would:
    // 1. Update your database
    // 2. Fulfill the order
    // 3. Notify the customer
    // etc.
  } else {
    // Payment failed
    console.log('Payment failed:', callbackData.ResultDesc);
  }
});


//complete implemantaion
const express = require('express');
const axios = require('axios');
const dotenv = require('dotenv');
const router = express.Router();

dotenv.config();

// Helper function to get the timestamp in YYYYMMDDHHmmss
const getTimestamp = () => {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');

    return `${year}${month}${day}${hours}${minutes}${seconds}`;
};

// Helper function to generate password
const getPassword = (timestamp) => {
    const shortCode = process.env.BUSINESS_SHORT_CODE;
    const passKey = process.env.PASS_KEY;
    const password = `${shortCode}${passKey}${timestamp}`;
    return Buffer.from(password).toString('base64');
};

// Function to get OAuth token
const getAccessToken = async () => {
    try {
        const url = 'https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials';
        const auth = Buffer.from(`${process.env.CONSUMER_KEY}:${process.env.CONSUMER_SECRET}`).toString('base64');

        const response = await axios.get(url, {
            headers: {
                'Authorization': `Basic ${auth}`,
            }
        });
        return response.data.access_token;
    } catch(error) {
        console.error('Error getting access token:', error);
        throw error;
    }
};

// Route to initiate STK Push
router.post('/stk-push', async (req, res) => {
  try {
    const { phoneNumber, amount } = req.body;
    
    // Validate inputs
    if (!phoneNumber || !amount) {
      return res.status(400).json({ error: 'Phone number and amount are required' });
    }
    
    // Format phone number
    let formattedPhone = phoneNumber;
    if (phoneNumber.startsWith('0')) {
      formattedPhone = `254${phoneNumber.slice(1)}`;
    } else if (phoneNumber.startsWith('+254')) {
      formattedPhone = phoneNumber.slice(1);
    }
    
    // Get access token
    const accessToken = await getAccessToken();
    
    // Prepare STK Push request
    const timestamp = getTimestamp();
    const password = getPassword(timestamp);
    const shortCode = process.env.BUSINESS_SHORT_CODE;
    
    const url = 'https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest';
    const data = {
      BusinessShortCode: shortCode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: 'CustomerPayBillOnline',
      Amount: amount,
      PartyA: formattedPhone,
      PartyB: shortCode,
      PhoneNumber: formattedPhone,
      CallBackURL: process.env.CALLBACK_URL,
      AccountReference: 'Test Payment',
      TransactionDesc: 'Test Payment'
    };
    
    // Make STK Push request
    const response = await axios.post(url, data, {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      }
    });
    
    // Return response to client
    return res.json({
      success: true,
      message: 'STK Push initiated successfully',
      data: response.data
    });
  } catch (error) {
    console.error('Error initiating STK Push:', error.response?.data || error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to initiate STK Push',
      error: error.response?.data || error.message
    });
  }
});

// Callback route to receive STK Push response
router.post('/callback', (req, res) => {
  console.log('STK Callback response:', JSON.stringify(req.body));
  
  // Extract info from callback
  const callbackData = req.body.Body.stkCallback;
  
  // Always respond to Safaricom with a success to acknowledge receipt
  res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
  
  // Process the callback data as needed for your application
  if (callbackData.ResultCode === 0) {
    // Payment successful
    const transactionDetails = callbackData.CallbackMetadata.Item;
    // Process the successful payment
    console.log('Payment successful');
  } else {
    // Payment failed
    console.log('Payment failed:', callbackData.ResultDesc);
  }
});

module.exports = router;

// In your app.js or index.js file:
const app = express();
app.use(express.json());
app.use('/api/mpesa', router);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});


//testing


To test your implementation, you’ll need a publicly accessible URL for the callback. During development, you can use ngrok:

npm install -g ngrok
ngrok http 3000
Then update your .env file with the ngrok URL:

CALLBACK_URL=https://your-ngrok-url/api/mpesa/callback
Now, make a POST request to your /api/mpesa/stk-push endpoint:

{
  "phoneNumber": "254708374149",
  "amount": "1"
}
In the sandbox environment, Safaricom provides specific test phone numbers and credentials.

Conclusion

Integrating M-Pesa STK Push into your Node.js application opens up a world of possibilities for businesses in East Africa. The implementation isn’t overly complex, but understanding the key components — timestamp generation, password creation, and OAuth authentication — is essential for a successful integration.

Remember that while we’ve focused on the sandbox environment in this guide, moving to production requires additional steps, including applying for production credentials from Safaricom and ensuring your system meets all security requirements.

With this implementation, you’re well on your way to providing a seamless payment experience for your customers in Kenya and beyond.

Additional Resources

Github Repository: Mpesa STK Push API Integration

