import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth"; // Added for OTP

// Official Configuration for Randy Fitness Studio (randygym-201ad)
const firebaseConfig = {
  apiKey: "AIzaSyDRvJM4a4a5eIQafyOqUA7Laye1GXyFPkg",
  authDomain: "randygym-201ad.firebaseapp.com",
  projectId: "randygym-201ad",
  storageBucket: "randygym-201ad.firebasestorage.app",
  messagingSenderId: "605792193284",
  appId: "1:605792193284:web:417b54c9b5ee4e45c7de51"
};

// Initialize the Firebase App
const app = initializeApp(firebaseConfig);

// Initialize Services
export const db = getFirestore(app);
export const auth = getAuth(app); // Exported for AuthProfile.jsx