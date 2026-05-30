require('dotenv').config();

const AUTH_URL = process.env.EXTERNAL_AUTH_URL || 'http://4.224.186.213/evaluation-service/auth';

let activeToken = null;
let tokenExpiry = 0; // Epoch timestamp in seconds

async function refreshAccessToken() {
  console.log("Attempting to renew Bearer token via external OAuth API...");
  
  const payload = {
    email: process.env.STUDENT_EMAIL,
    name: process.env.STUDENT_NAME,
    rollNo: process.env.STUDENT_ROLLNO,
    accessCode: process.env.ACCESS_CODE,
    clientID: process.env.CLIENT_ID,
    clientSecret: process.env.CLIENT_SECRET
  };

  try {
    const response = await fetch(AUTH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Authentication endpoint returned status ${response.status}: ${errorText}`);
    }

    const data = await response.json();
    if (!data.access_token) {
      throw new Error("Response did not contain access_token.");
    }

    activeToken = data.access_token;
    // expires_in is an epoch timestamp of expiration, e.g., 1780126327
    tokenExpiry = parseInt(data.expires_in) || (Math.floor(Date.now() / 1000) + 3600);
    
    console.log(`Bearer token successfully renewed. Expires at: ${new Date(tokenExpiry * 1000).toISOString()}`);
    return activeToken;
  } catch (error) {
    console.error("Token renewal failed:", error.message);
    throw error;
  }
}

async function getAccessToken(forceRefresh = false) {
  const currentTime = Math.floor(Date.now() / 1000);
  
  // If no token exists, or if it expires in less than 60 seconds, or if forceRefresh is requested
  if (!activeToken || (tokenExpiry - currentTime) < 60 || forceRefresh) {
    await refreshAccessToken();
  }
  return activeToken;
}

module.exports = {
  getAccessToken,
  forceRefreshToken: () => refreshAccessToken()
};
