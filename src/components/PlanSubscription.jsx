import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { db, auth } from '../firebase';
import { collection, addDoc, serverTimestamp, query, where, getDocs, getDoc, doc } from 'firebase/firestore';

function PlanSubscription() {
  const navigate = useNavigate();
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(false);

  // Available plans
  const plans = [
    {
      id: '1month',
      name: "1 Month",
      price: 2,
      originalPrice: 2500,
      features: [
        "Full Gym Access",
        "General Training",
        "Locker Room",
        "Cardio Zone",
        "Basic Support"
      ],
      popular: false
    },
    {
      id: '3month',
      name: "3 Month",
      price: 5000,
      originalPrice: 6500,
      features: [
        "Full Gym Access",
        "Personal Training Sessions",
        "Diet Consultation",
        "Progress Tracking",
        "Priority Support"
      ],
      popular: false
    },
    {
      id: '6month',
      name: "6 Month",
      price: 9000,
      originalPrice: 12000,
      features: [
        "Full Gym Access",
        "Personal Training Sessions",
        "Customized Diet Plan",
        "Body Composition Analysis",
        "Unlimited PT Consults",
        "Nutrition Guidance"
      ],
      popular: true
    },
    {
      id: '1year',
      name: "1 Year",
      price: 15000,
      originalPrice: 20000,
      features: [
        "Full Gym Access",
        "Personal Training Sessions",
        "Advanced Diet Planning",
        "Monthly Body Analysis",
        "24/7 Support",
        "Exclusive Member Benefits",
        "Guest Passes (2/month)"
      ],
      popular: false
    }
  ];

  // Load user data if logged in
  useEffect(() => {
    const loadUserData = async () => {
      if (auth.currentUser) {
        try {
          const userDocRef = doc(db, "users", auth.currentUser.uid);
          const userDocSnap = await getDoc(userDocRef);
          if (userDocSnap.exists()) {
            setUserData(userDocSnap.data());
          }
        } catch (error) {
          console.error("Error fetching user data:", error);
        }
      }
    };

    loadUserData();

    // Load Razorpay script
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    document.body.appendChild(script);

    return () => {
      document.body.removeChild(script);
    };
  }, []);

  const handlePlanSelect = (plan) => {
    setSelectedPlan(plan);
  };

  const handlePayment = async () => {
    if (!selectedPlan) return;

    // Check if user is logged in
    if (!auth.currentUser) {
      alert("Please sign in to purchase a membership.");
      navigate('/profile');
      return;
    }

    setLoading(true);

    try {
      // Razorpay payment options
      const options = {
        key: "rzp_live_SWGyvwcEOL0acZ", // Same key as in Payment.js
        amount: selectedPlan.price * 100, // Amount in paisa
        currency: "INR",
        name: "Randy Fitness Studio",
        description: `${selectedPlan.name} Membership`,
        image: "/clean-logo.png",

        handler: async function (response) {
          try {
            // Save order to Firestore
            const orderData = {
              customerName: userData?.name || 'Guest',
              customerEmail: userData?.email || 'guest@example.com',
              customerPhone: userData?.phone || auth.currentUser.phoneNumber,
              customerDob: userData?.dob || '1990-01-01',
              customerGender: userData?.gender || 'Male',
              planDetails: selectedPlan.name,
              amountPaid: selectedPlan.price,
              paymentId: response.razorpay_payment_id,
              paymentDate: serverTimestamp(),
              membershipStartDate: serverTimestamp(),
              membershipExpiryDate: new Date(Date.now() + getPlanDurationDays(selectedPlan.name) * 24 * 60 * 60 * 1000),
              status: 'completed',
              createdAt: serverTimestamp()
            };

            await addDoc(collection(db, "orders"), orderData);

            alert(`Payment successful! Welcome to Randy Fitness Studio. Your ${selectedPlan.name} membership is now active.`);
            navigate('/profile'); // Redirect back to dashboard

          } catch (error) {
            console.error("Error saving order:", error);
            alert("Payment successful but there was an error saving your order. Please contact support.");
          }
        },

        prefill: {
          name: userData?.name || '',
          email: userData?.email || '',
          contact: userData?.phone || auth.currentUser?.phoneNumber || ''
        },

        theme: {
          color: "#ea580c" // Orange theme
        },

        modal: {
          ondismiss: function() {
            setLoading(false);
          }
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.open();

    } catch (error) {
      console.error("Payment error:", error);
      alert("Payment failed. Please try again.");
      setLoading(false);
    }
  };

  const getPlanDurationDays = (planName) => {
    if (planName.includes('1 Year')) return 365;
    if (planName.includes('6 Month')) return 180;
    if (planName.includes('3 Month')) return 90;
    if (planName.includes('1 Month')) return 30;
    return 30;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 text-white">
      {/* Preloader for payment processing */}
      {loading && (
        <div className="fixed inset-0 z-[9999] bg-slate-950 flex flex-col items-center justify-center transition-all duration-1000">
          <div className="relative flex items-center justify-center">
            <div className="absolute w-48 h-48 border-[3px] border-orange-600/10 border-t-orange-600 rounded-full animate-spin"></div>
            <div className="z-10 animate-pulse">
              <img 
                src="/clean-logo.png" 
                alt="Randy Gym Logo" 
                className="w-32 h-32 object-contain drop-shadow-[0_0_15px_rgba(234,88,12,0.4)]"
                onError={(e) => { e.target.style.display = 'none'; }}
              />
            </div>
          </div>
          <div className="mt-12 text-center">
            <h2 className="text-xl font-black uppercase italic tracking-[0.4em] text-white">
              RANDY <span className="text-orange-600">GYM</span>
            </h2>
            <div className="w-full h-[1px] bg-gradient-to-r from-transparent via-orange-600 to-transparent mt-2 opacity-50"></div>
            <p className="text-gray-600 text-[10px] uppercase font-bold tracking-widest mt-4 animate-bounce">
              Processing your payment...
            </p>
          </div>
        </div>
      )}
      {/* Header */}
      <div className="bg-black border-b border-gray-800 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/profile')}
              className="text-gray-400 hover:text-gray-600 transition-colors"
              title="Back to Dashboard"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </button>
            <div>
              <h1 className="text-3xl font-black text-orange-600">Randy <span className="text-white text-xl">Fitness</span></h1>
              <p className="text-gray-600 text-xs font-bold uppercase tracking-wider">Choose Your Plan</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-gray-400 text-sm">Welcome back</p>
            <p className="text-white font-semibold">{userData?.name || 'Guest'}</p>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-6 py-12">
        {/* Hero Section */}
        <div className="text-center mb-16">
          <h2 className="text-5xl font-black text-white mb-6">
            Choose Your <span className="text-orange-600">Strength</span>
          </h2>
          <p className="text-xl text-gray-300 max-w-3xl mx-auto">
            Select the perfect membership plan that fits your fitness goals and lifestyle.
            All plans include full access to our premium facilities.
          </p>
        </div>

        {/* Plans Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-12">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={`relative bg-white rounded-2xl p-8 shadow-xl transition-all duration-300 cursor-pointer ${
                selectedPlan?.id === plan.id
                  ? 'ring-4 ring-orange-500 transform scale-105'
                  : 'hover:shadow-2xl hover:transform hover:scale-102'
              } ${plan.popular ? 'border-2 border-orange-500' : 'border border-gray-200'}`}
              onClick={() => handlePlanSelect(plan)}
            >
              {plan.popular && (
                <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                  <span className="bg-orange-600 text-white px-4 py-2 rounded-full text-sm font-bold uppercase">
                    Most Popular
                  </span>
                </div>
              )}

              <div className="text-center mb-6">
                <h3 className="text-2xl font-bold text-gray-800 mb-2">{plan.name}</h3>
                <div className="flex items-center justify-center gap-2 mb-4">
                  <span className="text-4xl font-black text-orange-600">₹{plan.price}</span>
                  <span className="text-lg text-gray-500 line-through">₹{plan.originalPrice}</span>
                </div>
                <div className="text-sm bg-green-100 text-green-800 px-3 py-1 rounded-full inline-block font-semibold">
                  Save ₹{plan.originalPrice - plan.price}
                </div>
              </div>

              <ul className="space-y-3 mb-8">
                {plan.features.map((feature, index) => (
                  <li key={index} className="flex items-center gap-3 text-gray-700">
                    <svg className="w-5 h-5 text-green-600 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    <span className="text-sm">{feature}</span>
                  </li>
                ))}
              </ul>

              <button
                className={`w-full py-3 px-6 rounded-xl font-bold text-lg transition-all ${
                  selectedPlan?.id === plan.id
                    ? 'bg-orange-600 text-white hover:bg-orange-700'
                    : 'bg-gray-100 text-gray-800 hover:bg-gray-200'
                }`}
                onClick={(e) => {
                  e.stopPropagation();
                  handlePlanSelect(plan);
                }}
              >
                {selectedPlan?.id === plan.id ? 'Selected' : 'Select Plan'}
              </button>
            </div>
          ))}
        </div>

        {/* Payment Section */}
        {selectedPlan && (
          <div className="bg-white rounded-2xl p-8 shadow-xl max-w-2xl mx-auto">
            <div className="text-center mb-8">
              <h3 className="text-3xl font-bold text-gray-800 mb-4">Complete Your Purchase</h3>
              <div className="bg-gray-50 rounded-xl p-6 inline-block">
                <p className="text-lg text-gray-600 mb-2">Selected Plan</p>
                <p className="text-2xl font-black text-orange-600">{selectedPlan.name}</p>
                <p className="text-3xl font-black text-gray-800 mt-2">₹{selectedPlan.price}</p>
              </div>
            </div>

            <div className="flex gap-4">
              <button
                onClick={() => setSelectedPlan(null)}
                className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-800 py-4 px-6 rounded-xl font-bold transition-colors"
                disabled={loading}
              >
                Change Plan
              </button>
              <button
                onClick={handlePayment}
                disabled={loading}
                className="flex-1 bg-gradient-to-r from-orange-600 to-orange-700 hover:from-orange-700 hover:to-orange-800 text-white py-4 px-6 rounded-xl font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                    Processing...
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                    </svg>
                    Pay Now
                  </>
                )}
              </button>
            </div>

            <div className="mt-6 text-center">
              <p className="text-sm text-gray-500">
                Secure payment powered by Razorpay • Instant activation after payment
              </p>
            </div>
          </div>
        )}

        {/* Features Section */}
        {!selectedPlan && (
          <div className="bg-white rounded-2xl p-8 shadow-xl max-w-4xl mx-auto">
            <h3 className="text-3xl font-bold text-gray-800 text-center mb-8">Why Choose Randy Fitness?</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="text-center">
                <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                </div>
                <h4 className="text-xl font-bold text-gray-800 mb-2">Expert Training</h4>
                <p className="text-gray-600">Professional trainers with years of experience to guide your fitness journey.</p>
              </div>
              <div className="text-center">
                <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                  </svg>
                </div>
                <h4 className="text-xl font-bold text-gray-800 mb-2">Premium Equipment</h4>
                <p className="text-gray-600">State-of-the-art equipment and modern facilities for the best workout experience.</p>
              </div>
              <div className="text-center">
                <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                  </svg>
                </div>
                <h4 className="text-xl font-bold text-gray-800 mb-2">Flexible Plans</h4>
                <p className="text-gray-600">Choose from multiple membership options that fit your schedule and budget.</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default PlanSubscription;