import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import { auth, db } from './firebase'; 
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

// Core Components
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import About from './components/About';
import Plans from './components/plans';
import Payment from './components/Payment';
import Inquiry from './components/Inquiry';
import Admin from './Admin';

// Feature Components
import Preloader from './components/Preloader';
import BMICalculator from './components/BMICalculator';

// Gallery Components
import GalleryPage from './components/GalleryPage';
import CardioGallery from './components/CardioGallery';

// New Auth & Profile Component
import AuthProfile from './AuthProfile';
import QuickPaymentFlow from './components/QuickPaymentFlow';
import PlanSubscription from './components/PlanSubscription'; 

function App() {
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [isQuickPaymentOpen, setIsQuickPaymentOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [userData, setUserData] = useState(null);

  // Monitor auth state and fetch user data
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        try {
          const userDocRef = doc(db, "users", user.uid);
          const userDocSnap = await getDoc(userDocRef);
          if (userDocSnap.exists()) {
            setUserData(userDocSnap.data());
            
            // Check if there's a direct payment plan waiting
            const directPaymentPlan = sessionStorage.getItem('directPaymentPlan');
            if (directPaymentPlan) {
              const plan = JSON.parse(directPaymentPlan);
              setSelectedPlan(plan);
              setIsPaymentOpen(true);
              sessionStorage.removeItem('directPaymentPlan');
            }
          }
        } catch (error) {
          console.error("Error fetching user data:", error);
        }
      } else {
        setUserData(null);
      }
    });
    return () => unsubscribe();
  }, []);

  const handleJoin = (plan) => {
    // If user is logged in, open payment with their data
    if (auth.currentUser) {
      setSelectedPlan(plan);
      setIsPaymentOpen(true);
      return;
    }

    // If not logged in, redirect to profile for registration/login
    alert("Please Sign Up / Sign In to create your profile before buying a subscription.");
    window.location.href = "/profile"; 
  };

  // Direct payment from homepage - show quick payment flow
  const handleDirectPayment = (plan) => {
    setSelectedPlan(plan);
    setIsQuickPaymentOpen(true);
  };

  // Called when QuickPaymentFlow completes - open payment with user data
  const handlePaymentReady = (userData) => {
    setUserData(userData);
    setIsQuickPaymentOpen(false);
    setIsPaymentOpen(true);
  };

  const closePayment = () => {
    setIsPaymentOpen(false);
    setSelectedPlan(null);
  };

  const MainSite = () => (
    <div className="bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 min-h-screen text-white selection:bg-orange-600 selection:text-white font-sans antialiased overflow-x-hidden">
      <Preloader />
      
      <Navbar />
      
      <main>
        <Hero />

        {/* PROFESSIONAL AUTH NAVIGATION - Placed exactly below Hero Start Training Section */}
        <div className="flex flex-col items-center justify-center pt-12 pb-24 px-6 relative z-10">
          <Link 
            to="/profile" 
            className="group relative w-full max-w-sm overflow-hidden text-white text-center py-5 px-10 rounded-xl font-bold uppercase tracking-wide transition-all duration-300 active:scale-95 text-lg flex items-center justify-center gap-3 shadow-xl bg-gradient-to-r from-orange-800 to-orange-900 hover:from-orange-700 hover:to-orange-800 border border-orange-700/50"
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px) scale(1.02)';
              e.currentTarget.style.boxShadow = '0 20px 40px rgba(154, 52, 18, 0.4)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0) scale(1)';
              e.currentTarget.style.boxShadow = '0 10px 30px rgba(154, 52, 18, 0.3)';
            }}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
            </svg>
            SIGN UP
          </Link>
          
          <p className="mt-6 text-gray-400 text-sm font-semibold uppercase tracking-wide text-center">
            Already have an account? 
            <Link to="/profile" className="ml-2 text-orange-300 hover:text-orange-200 underline underline-offset-4 decoration-orange-600/50 transition-all hover:decoration-orange-500 font-bold">
              Sign In
            </Link>
          </p>
        </div>

        <About />
        <BMICalculator />
        <div id="plans">
          <Plans onJoin={handleJoin} onDirectPayment={handleDirectPayment} />
        </div>
        <Inquiry /> 
      </main>

      {isQuickPaymentOpen && selectedPlan && (
        <QuickPaymentFlow 
          plan={selectedPlan} 
          onClose={() => setIsQuickPaymentOpen(false)}
          onPaymentReady={handlePaymentReady}
        />
      )}

      {isPaymentOpen && selectedPlan && (
        <Payment 
          plan={selectedPlan} 
          onClose={closePayment}
          userData={userData}
        />
      )}

      <footer className="bg-slate-950 py-16 px-6 border-t border-slate-900">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-8">
          <div className="text-center md:text-left">
            <h2 className="text-2xl font-black uppercase tracking-tighter italic">
              RANDY <span className="text-orange-600">FITNESS</span>
            </h2>
            <p className="text-gray-500 text-xs mt-2 uppercase tracking-widest font-bold">
              Premium Training Ground • Kovaipudur
            </p>
          </div>
          
          <div className="flex flex-wrap justify-center gap-6 text-[10px] font-black uppercase tracking-widest text-gray-400">
            <a href="#about" className="hover:text-orange-600 transition-colors">About</a>
            <a href="#profile" className="hover:text-orange-600 transition-colors">Signup/Signin</a>
            <a href="#plans" className="hover:text-orange-600 transition-colors">Plans</a>
            <a href="#inquiry" className="hover:text-orange-600 transition-colors">Inquiry</a>
          </div>

          <div className="text-gray-700 text-[9px] uppercase font-black italic tracking-widest">
            © 2026 Randy Fitness Studio. All Rights Reserved.
          </div>
        </div>
      </footer>
    </div>
  );

  return (
    <Router>
      <Routes>
        <Route path="/" element={<MainSite />} />
        <Route path="/profile" element={<AuthProfile />} />
        <Route path="/subscription" element={<PlanSubscription />} />
        <Route path="/admin-portal" element={<Admin />} />
        <Route path="/strength-lab" element={<GalleryPage />} />
        <Route path="/cardio-zone" element={<CardioGallery />} />
      </Routes>
    </Router>
  );
}

export default App;