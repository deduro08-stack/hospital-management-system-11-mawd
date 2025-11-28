const firebaseConfig = {
  apiKey: "AIzaSyDHOnrdrqqybic9hOAj2qqJNVoqAGBr4kM",
  authDomain: "hospital-web-49462.firebaseapp.com",
  projectId: "hospital-web-49462",
  storageBucket: "hospital-web-49462.firebasestorage.app",
  messagingSenderId: "112889673340",
  appId: "1:112889673340:web:3b19baea27efbc80f67bf9",
  measurementId: "G-39KHZLV2EV"
};

if (typeof firebase !== 'undefined') {
    try {
        firebase.initializeApp(firebaseConfig);
        
        window.auth = firebase.auth();
        window.db = firebase.firestore();
        
        console.log("Firebase initialized successfully. auth and db are global.");

    } catch (e) {
        console.error("Firebase Initialization Error:", e);
    }
    
} else {
    console.error("Firebase SDK not found. Please check index.html script tags.");
}