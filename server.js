
// server.js
const express = require("express");
const axios = require("axios");
const bodyParser = require("body-parser");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(express.static("public")); // Serve frontend files

// 1️⃣ GENERATE MPESA TOKEN
async function generateToken() {
  const consumer_key = "YOUR_CONSUMER_KEY";       // Replace with sandbox consumer key
  const consumer_secret = "YOUR_CONSUMER_SECRET"; // Replace with sandbox consumer secret

  const url = "https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials";

  const auth = "Basic " + Buffer.from(consumer_key + ":" + consumer_secret).toString("base64");

  try {
    const response = await axios.get(url, {
      headers: { Authorization: auth }
    });
    return response.data.access_token;
  } catch (error) {
    console.error("Token Generation Error:", error.response?.data || error.message);
    throw new Error("Failed to generate access token");
  }
}

// 2️⃣ STK PUSH ENDPOINT
app.post("/stkpush", async (req, res) => {
  try {
    let { phone, amount } = req.body;

    // ✅ SANDBOX ONLY: enforce test number
    phone = "254708374149"; // Sandbox test number

    // Generate token
    const token = await generateToken();

    // Timestamp YYYYMMDDHHMMSS
    const date = new Date();
    const timestamp =
      date.getFullYear().toString() +
      (date.getMonth() + 1).toString().padStart(2, "0") +
      date.getDate().toString().padStart(2, "0") +
      date.getHours().toString().padStart(2, "0") +
      date.getMinutes().toString().padStart(2, "0") +
      date.getSeconds().toString().padStart(2, "0");

    // STK Push credentials
    const shortCode = "174379";           // Sandbox shortcode
    const passkey = "YOUR_PASSKEY";       // Sandbox passkey
    const password = Buffer.from(shortCode + passkey + timestamp).toString("base64");

    // STK Push URL
    const stkURL = "https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest";

    // Headers
    const headers = {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    };

    // Request body
    const requestBody = {
      BusinessShortCode: shortCode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: "CustomerPayBillOnline",
      Amount: Number(amount),
      PartyA: phone,
      PartyB: shortCode,
      PhoneNumber: phone,
      CallBackURL: "https://your-ngrok-url/callback", // Replace with your public URL
      AccountReference: "Test",
      TransactionDesc: "Payment Test"
    };

    // Send STK Push
    const response = await axios.post(stkURL, requestBody, { headers });

    res.json(response.data);
  } catch (error) {
    console.error("STK Push Error:", error.response?.data || error.message);
    res.status(500).json(error.response?.data || { error: error.message });
  }
});

// 3️⃣ CALLBACK ENDPOINT (for sandbox testing)
app.post("/callback", (req, res) => {
  console.log("MPesa Callback Received:", req.body);
  res.status(200).send("Received");
});

// 4️⃣ START SERVER
const PORT = 3000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
