import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyCqO-lfUDsHfqWNYFxwt9UhGXTpUTt-nr4",
  authDomain: "field-project-8514d.firebaseapp.com",
  projectId: "field-project-8514d",
  storageBucket: "field-project-8514d.appspot.com",
  messagingSenderId: "102774006009",
  appId: "1:102774006009:web:dc7ade88bcde79b8338228",
  measurementId: "G-H2SBTGCL6R"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize and export Firebase services
export const auth = getAuth(app);
export const firestore = getFirestore(app);
