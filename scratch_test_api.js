const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJNYXBDbGFpbXMiOnsiYXVkIjoiaHR0cDovLzIwLjI0NC41Ni4xNDQvZXZhbHVhdGlvbi1zZXJ2aWNlIiwiZW1haWwiOiJzdXJ5YWd1cnJhbTMwQGdtYWlsLmNvbSIsImV4cCI6MTc4MDEyNjMyNywiaWF0IjoxNzgwMTI1NDI3LCJpc3MiOiJBZmZvcmQgTWVkaWNhbCBUZWNobm9sb2dpZXMgUHJpdmF0ZSBMaW1pdGVkIiwianRpIjoiY2Y2Y2ExMzYtMWQ2Ni00ZjVhLWFjNzctOWQyZTM2NzZjOGQyIiwibG9jYWxlIjoiZW4tSU4iLCJuYW1lIjoiZ3VycmFtIGplZXZhbiBzdXJ5YSIsInN1YiI6IjY0YjgyYTVhLTQxMDMtNGI0Ni04NWJhLTg0NmRjN2Q2ZTIwNCJ9LCJlbWFpbCI6InN1cnlhZ3VycmFtMzBAZ21haWwuY29tIiwibmFtZSI6Imd1cnJhbSBqZWV2YW4gc3VyeWEiLCJyb2xsTm8iOiIyMzAwMDMwMjQ2IiwiYWNjZXNzQ29kZSI6IkF2ckFBSyIsImNsaWVudElEIjoiNjRiODJhNWEtNDEwMy00YjQ2LTg1YmEtODQ2ZGM3ZDZlMjA0IiwiY2xpZW50U2VjcmV0IjoiZktzeEdtRk1QdnZyV21VdyJ9.UqfNDLzctdU0UY-8VRutJMVbhlVM1y4VtFvYJ49HJdo";
const baseUrl = "http://4.224.186.213/evaluation-service";

async function testApi() {
  try {
    console.log("Fetching notifications from external API...");
    const url = `${baseUrl}/notifications?limit=5&page=1`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });
    
    console.log("Response status:", response.status);
    const data = await response.json();
    console.log("Response data shape:", JSON.stringify(data, null, 2));
  } catch (error) {
    console.error("Error fetching API:", error);
  }
}

testApi();
