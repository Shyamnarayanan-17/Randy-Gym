import React, { useState } from 'react';
import { RecaptchaVerifier, signInWithPhoneNumber, signOut } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase';

function QuickPaymentFlow({ plan, onClose, onPaymentReady }) {
  const [step, setStep] = useState('phone'); // 'phone' → 'verify' → 'profile' (if new)
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otp, setOtp] = useState('');
  const [confirmationResult, setConfirmationResult] = useState(null);
  const [userExists, setUserExists] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Quick signup form for new users
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    gender: 'Male'
  });

  // Setup Recaptcha
  const setupRecaptcha = () => {
    if (!window.recaptchaVerifier) {
      window.recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', { 
        size: 'invisible' 
      });
    }
  };

  // Step 1: Send OTP to phone number
  const handlePhoneSubmit = async (e) => {
    e.preventDefault();
    if (!phoneNumber.trim()) {
      setError('Please enter phone number');
      return;
    }

    if (phoneNumber.length < 10) {
      setError('Phone number must be 10 digits');
      return;
    }

    setError('');
    setLoading(true);

    try {
      setupRecaptcha();
      const appVerifier = window.recaptchaVerifier;

      // Format phone number with country code
      const formattedPhone = '+91' + phoneNumber.replace(/\D/g, '').slice(-10);

      const result = await signInWithPhoneNumber(auth, formattedPhone, appVerifier);
      setConfirmationResult(result);
      setStep('verify');
      setError('');
    } catch (err) {
      console.error('Phone auth error:', err);
      setError(err.message || 'Failed to send OTP. Try again.');
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify OTP and check if user exists
  const handleOTPVerify = async (e) => {
    e.preventDefault();
    if (!otp.trim()) {
      setError('Please enter OTP');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const userCredential = await confirmationResult.confirm(otp);
      const user = userCredential.user;

      // Check if user profile exists in Firestore
      const userDocRef = doc(db, 'users', user.uid);
      const userDocSnap = await getDoc(userDocRef);

      if (userDocSnap.exists()) {
        // Existing user - proceed to payment with their data
        setUserExists(true);
        await onPaymentReady({
          uid: user.uid,
          ...userDocSnap.data(),
          phone: phoneNumber
        });
      } else {
        // New user - show quick profile form
        setUserExists(false);
        setStep('profile');
      }
    } catch (err) {
      console.error('OTP verification error:', err);
      setError(err.message || 'Invalid OTP. Try again.');
    } finally {
      setLoading(false);
    }
  };

  // Step 3: Create profile for new user
  const handleProfileCreate = async (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.email.trim()) {
      setError('Please fill all fields');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      setError('Invalid email format');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const user = auth.currentUser;
      const newUserData = {
        uid: user.uid,
        phone: phoneNumber,
        name: formData.name,
        email: formData.email,
        gender: formData.gender,
        createdAt: serverTimestamp(),
        registrationSource: 'payment'
      };

      // Save user profile to Firestore
      await setDoc(doc(db, 'users', user.uid), newUserData);

      // Proceed to payment
      await onPaymentReady(newUserData);
    } catch (err) {
      console.error('Profile creation error:', err);
      setError(err.message || 'Failed to create profile');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async () => {
    try {
      if (userExists === false && auth.currentUser) {
        await signOut(auth);
      }
    } catch (err) {
      console.error('Sign out error:', err);
    }
    onClose();
  };

  // STEP 1: PHONE NUMBER INPUT
  if (step === 'phone') {
    return (
      <div className="fixed inset-0 bg-slate-950/80 z-[300] flex items-center justify-center p-4">
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 max-w-md w-full space-y-6 animate-in zoom-in duration-300">
          <div className="text-center">
            <h2 className="text-3xl font-black text-white uppercase italic tracking-tighter">
              Start Your <span className="text-orange-600">Membership</span>
            </h2>
            <p className="text-gray-400 text-sm mt-2 uppercase tracking-widest font-bold">
              Plan: {plan?.name}
            </p>
          </div>

          <form onSubmit={handlePhoneSubmit} className="space-y-4">
            <div>
              <label className="block text-white font-black uppercase text-xs tracking-widest mb-2">
                Phone Number
              </label>
              <div className="flex gap-2">
                <span className="bg-slate-800 px-3 py-3 rounded-lg text-orange-600 font-black">+91</span>
                <input
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="10-digit number"
                  className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-orange-600 font-mono"
                  maxLength="10"
                />
              </div>
              <p className="text-gray-500 text-xs mt-1">We'll verify this number</p>
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/50 text-red-300 text-sm px-4 py-3 rounded-lg">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-orange-600 to-orange-500 text-white font-black py-3 rounded-lg uppercase tracking-widest hover:shadow-lg hover:shadow-orange-600/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Sending OTP...' : 'Continue'}
            </button>

            <button
              type="button"
              onClick={handleCancel}
              className="w-full bg-slate-800 text-gray-300 font-black py-3 rounded-lg uppercase tracking-widest hover:bg-slate-700 transition-all"
            >
              Cancel
            </button>
          </form>

          <div id="recaptcha-container"></div>
        </div>
      </div>
    );
  }

  // STEP 2: OTP VERIFICATION
  if (step === 'verify') {
    return (
      <div className="fixed inset-0 bg-slate-950/80 z-[300] flex items-center justify-center p-4">
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 max-w-md w-full space-y-6 animate-in zoom-in duration-300">
          <div className="text-center">
            <h2 className="text-3xl font-black text-white uppercase italic tracking-tighter">
              Verify <span className="text-orange-600">OTP</span>
            </h2>
            <p className="text-gray-400 text-sm mt-2">
              Enter OTP sent to +91{phoneNumber}
            </p>
          </div>

          <form onSubmit={handleOTPVerify} className="space-y-4">
            <div>
              <label className="block text-white font-black uppercase text-xs tracking-widest mb-2">
                OTP (6 digits)
              </label>
              <input
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-4 text-2xl text-center text-white placeholder-gray-500 focus:outline-none focus:border-orange-600 tracking-widest font-mono"
                maxLength="6"
              />
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/50 text-red-300 text-sm px-4 py-3 rounded-lg">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-orange-600 to-orange-500 text-white font-black py-3 rounded-lg uppercase tracking-widest hover:shadow-lg hover:shadow-orange-600/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Verifying...' : 'Verify & Continue'}
            </button>

            <button
              type="button"
              onClick={() => setStep('phone')}
              className="w-full bg-slate-800 text-gray-300 font-black py-3 rounded-lg uppercase tracking-widest hover:bg-slate-700 transition-all"
            >
              Back
            </button>
          </form>
        </div>
      </div>
    );
  }

  // STEP 3: PROFILE SETUP FOR NEW USERS
  if (step === 'profile') {
    return (
      <div className="fixed inset-0 bg-slate-950/80 z-[300] flex items-center justify-center p-4">
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 max-w-md w-full space-y-6 animate-in zoom-in duration-300">
          <div className="text-center">
            <h2 className="text-3xl font-black text-white uppercase italic tracking-tighter">
              Complete Your <span className="text-orange-600">Profile</span>
            </h2>
            <p className="text-gray-400 text-sm mt-2">Quick setup before payment</p>
          </div>

          <form onSubmit={handleProfileCreate} className="space-y-4">
            <div>
              <label className="block text-white font-black uppercase text-xs tracking-widest mb-2">
                Full Name
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Your name"
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-orange-600"
              />
            </div>

            <div>
              <label className="block text-white font-black uppercase text-xs tracking-widest mb-2">
                Email
              </label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="your@email.com"
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-orange-600"
              />
            </div>

            <div>
              <label className="block text-white font-black uppercase text-xs tracking-widest mb-2">
                Gender
              </label>
              <select
                value={formData.gender}
                onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-orange-600"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/50 text-red-300 text-sm px-4 py-3 rounded-lg">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-orange-600 to-orange-500 text-white font-black py-3 rounded-lg uppercase tracking-widest hover:shadow-lg hover:shadow-orange-600/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Creating Profile...' : 'Proceed to Payment'}
            </button>

            <button
              type="button"
              onClick={handleCancel}
              className="w-full bg-slate-800 text-gray-300 font-black py-3 rounded-lg uppercase tracking-widest hover:bg-slate-700 transition-all"
            >
              Cancel
            </button>
          </form>
        </div>
      </div>
    );
  }

  return null;
}

export default QuickPaymentFlow;
