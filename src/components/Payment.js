import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase'; 
import { collection, addDoc, serverTimestamp, query, where, getDocs, getDoc, doc } from 'firebase/firestore';

function Payment({ plan, onClose, userData = null }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('Male');
  const [loading, setLoading] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [receiptId, setReceiptId] = useState('');

  const normalizePhoneNumber = (value) => {
    const digits = (value || '').toString().replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) return digits.slice(-10);
    if (digits.length === 11 && digits.startsWith('0')) return digits.slice(-10);
    if (digits.length === 10) return digits;
    return digits;
  };

  // Auto-populate form if user data is provided (logged-in user)
  useEffect(() => {
    const prefillUserData = async () => {
      let userInfo = userData;
      
      // If no userData prop but user is authenticated, fetch from Firestore
      if (!userInfo && auth.currentUser) {
        try {
          const userDocRef = doc(db, "users", auth.currentUser.uid);
          const userDocSnap = await getDoc(userDocRef);
          if (userDocSnap.exists()) {
            userInfo = userDocSnap.data();
          }
        } catch (error) {
          console.error("Error fetching user data:", error);
        }
      }

      // Pre-fill form if user data exists
      if (userInfo) {
        setName(userInfo.name || '');
        setEmail(userInfo.email || '');
        setPhone(normalizePhoneNumber(userInfo.phone || userInfo.phoneNumber || ''));
        setGender(userInfo.gender || 'Male');
      }
    };

    prefillUserData();
  }, [userData]);

  const finalPrice = plan?.price || 0;

  const getPlanDurationDays = (planName) => {
    if (planName.includes('1 Year')) return 365;
    if (planName.includes('6 Month')) return 180;
    if (planName.includes('3 Month')) return 90;
    return 30;
  };

  const getActiveMembership = async (phoneNumber) => {
    const normalizedPhone = normalizePhoneNumber(phoneNumber);
    if (!normalizedPhone) return null;
    try {
      const ordersRef = collection(db, "orders");
      const membershipQuery = query(ordersRef, where("customerPhone", "==", normalizedPhone));
      const querySnapshot = await getDocs(membershipQuery);
      if (querySnapshot.empty) return null;

      const now = new Date();
      const activeOrders = querySnapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .map(order => {
          const paymentDate = order.paymentDate?.toDate?.() || new Date(order.paymentDate || order.createdAt?.toDate?.() || new Date(order.createdAt || 0));
          const membershipStartDate = order.membershipStartDate?.toDate?.() || paymentDate;
          const planDurationDays = getPlanDurationDays(order.planDetails || '');
          const membershipExpiryDate = order.membershipExpiryDate?.toDate?.() || new Date(membershipStartDate.getTime() + planDurationDays * 24 * 60 * 60 * 1000);
          const isActive = now >= membershipStartDate && now < membershipExpiryDate;
          return { ...order, paymentDate, membershipStartDate, membershipExpiryDate, isActive };
        })
        .filter(order => order.isActive)
        .sort((a, b) => b.membershipExpiryDate - a.membershipExpiryDate);

      return activeOrders[0] || null;
    } catch (error) {
      console.error("Active membership lookup failed:", error);
      return null;
    }
  };

  const handlePayment = async (e) => {
    e.preventDefault();
    
    // Validation
    if (!name || !email || !phone || !dob) {
      alert("Please fill all fields.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      alert("Please enter valid email.");
      return;
    }

    if (phone.length < 10) {
      alert("Please enter valid phone number (10 digits).");
      return;
    }

    if (!window.Razorpay) {
      alert("Razorpay SDK not loaded. Check your connection.");
      return;
    }

    const phoneToCheck = normalizePhoneNumber(phone || userData?.phone || userData?.phoneNumber || '');
    const activeMembership = await getActiveMembership(phoneToCheck);
    if (activeMembership) {
      alert(`You already have an active membership until ${activeMembership.membershipExpiryDate.toLocaleDateString()}. Please wait until it expires before buying a new plan.`);
      return;
    }

    setLoading(true);

    const options = {
      key: "rzp_live_SWGyvwcEOL0acZ",
      amount: finalPrice * 100,
      currency: "INR",
      name: "Randy Fitness Studio",
      description: `${plan?.name} Membership`,
      handler: async function (response) {
        try {
          const now = new Date();
          const planDurationDays = getPlanDurationDays(plan.name);
          const membershipStartDate = now;
          const membershipExpiryDate = new Date(now.getTime() + planDurationDays * 24 * 60 * 60 * 1000);

          await addDoc(collection(db, "orders"), {
            to: email, 
            message: {
              subject: `Receipt: Your ${plan.name} Membership at Randy Fitness`,
              html: `
                <div style="font-family: sans-serif; padding: 20px; border: 1px solid #eee;">
                  <h2 style="color: #ea580c;">RANDY FITNESS STUDIO</h2>
                  <p>Hello ${name}, your payment was successful.</p>
                  <hr/>
                  <p><b>Plan:</b> ${plan.name}</p>
                  <p><b>Amount Paid:</b> ₹${finalPrice}</p>
                  <p><b>Transaction ID:</b> ${response.razorpay_payment_id}</p>
                  <p><b>Member Gender:</b> ${gender}</p>
                  <p><b>Membership Expires:</b> ${membershipExpiryDate.toLocaleDateString()}</p>
                  <hr/>
                  <p style="font-size: 10px; color: #666;">Present this at Kovaipudur branch to activate.</p>
                </div>
              `
            },
            customerName: name,
            customerPhone: normalizePhoneNumber(phone),
            customerDob: dob,
            customerGender: gender,
            paymentId: response.razorpay_payment_id,
            planDetails: plan.name,
            amountPaid: finalPrice,
            paymentDate: now,
            membershipStartDate,
            membershipExpiryDate,
            createdAt: serverTimestamp()
          });

          setReceiptId(response.razorpay_payment_id);
          setPaymentSuccess(true);
        } catch (error) {
          console.error("Firestore Error:", error);
          alert("Payment verified but failed to save. Contact Admin.");
        }
        setLoading(false);
      },
      prefill: { name, email, contact: phone },
      theme: { color: "#ea580c" }
    };

    const rzp = new window.Razorpay(options);
    rzp.open();
    setLoading(false);
  };

  if (paymentSuccess) {
    return (
      <div className="fixed inset-0 bg-slate-950 z-[200] flex items-center justify-center p-6 text-center">
        <div className="max-w-md w-full space-y-8 animate-in zoom-in duration-300">
          <div className="w-20 h-20 bg-orange-600 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-orange-600/40">
            <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="4" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <div className="space-y-2">
            <h2 className="text-3xl font-black text-white uppercase italic tracking-tighter">Subscription <span className="text-orange-500">Successful</span></h2>
            <p className="text-orange-500 font-bold uppercase text-[10px] tracking-[0.3em]">Plan successfully subscribed</p>
          </div>
          <div className="bg-slate-900 border border-slate-800 p-8 rounded-[2.5rem] text-left">
            <p className="text-gray-400 text-sm leading-relaxed">
              Hello <span className="text-white font-bold">{name}</span>, your membership is active. 
              The remaining details and receipt have been sent to: 
              <span className="block mt-2 text-orange-400 font-mono font-bold">{email}</span>
            </p>
          </div>
          <button onClick={onClose} className="w-full bg-white text-black py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-orange-600 hover:text-white transition-all">Done</button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-slate-950/95 backdrop-blur-xl flex items-center justify-center p-4 z-[100]">
      <div className="bg-slate-900 border border-slate-800 rounded-[3rem] max-w-md w-full overflow-hidden shadow-2xl">
        <div className="bg-orange-600 p-8 text-center relative">
          <button onClick={onClose} className="absolute top-6 right-6 text-orange-200 hover:text-white transition text-xl">✕</button>
          <h2 className="text-2xl font-black text-white uppercase italic tracking-tighter">Join the Squad</h2>
          {auth.currentUser && (
            <p className="text-orange-100 text-xs font-bold mt-2 uppercase tracking-wider">✓ Logged In Member</p>
          )}
        </div>
        
        {/* Info Banner */}
        <div className="bg-blue-900/30 border-b border-blue-800 p-4 mx-8 mt-6 rounded-xl">
          <p className="text-blue-200 text-xs font-bold leading-relaxed">
            {auth.currentUser 
              ? "✓ Your profile data is auto-filled. Please confirm to proceed with payment."
              : "Enter your details below to complete your subscription."}
          </p>
        </div>

        <form onSubmit={handlePayment} className="p-8 space-y-4">
          <div className="space-y-3">
            <input type="text" placeholder="FULL NAME" required className="w-full px-5 py-4 bg-slate-950 border border-slate-800 rounded-2xl text-white outline-none focus:border-orange-600 font-bold" value={name} onChange={(e) => setName(e.target.value)} />
            <input type="email" placeholder="EMAIL ADDRESS" required className="w-full px-5 py-4 bg-slate-950 border border-slate-800 rounded-2xl text-white outline-none focus:border-orange-600 font-bold" value={email} onChange={(e) => setEmail(e.target.value)} />
            <input type="tel" placeholder="PHONE NUMBER" required className="w-full px-5 py-4 bg-slate-950 border border-slate-800 rounded-2xl text-white outline-none focus:border-orange-600 font-bold" value={phone} onChange={(e) => setPhone(e.target.value)} />
            
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-gray-500 uppercase ml-2 italic">Select DOB</label>
                <input 
                  type="date" 
                  required 
                  className="w-full px-5 py-4 bg-slate-950 border border-slate-800 rounded-2xl text-white outline-none focus:border-orange-600 font-bold [color-scheme:dark]" 
                  value={dob} 
                  onChange={(e) => setDob(e.target.value)} 
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-gray-500 uppercase ml-2 italic">Gender</label>
                <select className="w-full px-5 py-4 bg-slate-950 border border-slate-800 rounded-2xl text-white outline-none focus:border-orange-600 font-bold appearance-none cursor-pointer" value={gender} onChange={(e) => setGender(e.target.value)}>
                  <option value="Male">MALE</option>
                  <option value="Female">FEMALE</option>
                  <option value="Other">OTHER</option>
                </select>
              </div>
            </div>
          </div>
          <div className="pt-4 border-t border-slate-800 flex justify-between items-center px-2">
            <span className="text-gray-500 text-[10px] font-black uppercase">Grand Total</span>
            <span className="text-3xl font-black text-white italic tracking-tighter">₹{finalPrice}</span>
          </div>
          <button type="submit" disabled={loading} className="w-full bg-orange-600 hover:bg-orange-500 disabled:bg-slate-700 text-white py-5 rounded-2xl font-black uppercase tracking-widest transition-all shadow-lg active:scale-95 shadow-orange-600/20">
            {loading ? 'PROCESSING...' : 'PAY NOW'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default Payment;