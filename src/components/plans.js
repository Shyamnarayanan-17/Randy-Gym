import React from 'react';

function Plans({ onJoin, onDirectPayment }) {
  const tiers = [
    { name: "1 Month", price: 1, features: ["Full Gym Access", "General Training", "Locker Room", "Cardio Zone"] },
    { name: "6 Month", price: 5000, features: ["Full Gym Access", "Standard Diet Plan", "Student Discount Available"], popular: true },
    { name: "1 Year", price: 8000, features: ["Full Gym Access", "Personalized Diet Plan", "Body Composition Analysis", "Unlimited PT Consults"] }
  ];

  return (
    <section id="plans" className="bg-gradient-to-b from-gray-900 via-gray-800 to-gray-900 py-24 px-4 relative">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-4xl font-black uppercase italic tracking-tighter mb-4 text-white">
            CHOOSE YOUR <span className="bg-gradient-to-r from-orange-700 to-orange-900 bg-clip-text text-transparent">STRENGTH</span>
          </h2>
          <div className="w-24 h-1 bg-gradient-to-r from-orange-800 to-orange-900 mx-auto rounded-full"></div>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {tiers.map((plan, idx) => (
            <div key={idx} className={`p-8 rounded-[2rem] border ${plan.popular ? 'border-orange-500 bg-slate-950 shadow-[0_30px_60px_-24px_rgba(234,88,12,0.8)] scale-[1.015]' : 'border-slate-700 bg-slate-900/90'} transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl`}>
              <div className="flex items-center justify-between mb-6 gap-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.35em] text-slate-500 font-bold">{plan.name}</p>
                  <p className="text-3xl font-black text-white mt-3">₹{plan.price}</p>
                </div>
                {plan.popular && (
                  <span className="inline-flex items-center rounded-full bg-orange-500/15 text-orange-200 px-3 py-1 text-xs font-black uppercase tracking-[0.24em] border border-orange-500/30">
                    Most Popular
                  </span>
                )}
              </div>
              <ul className="space-y-4 mb-10 text-slate-400">
                {plan.features.map((f, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <span className="mt-1 text-orange-400">•</span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <div className="space-y-3">
                <button 
                  onClick={() => onJoin(plan)} 
                  className="w-full py-4 rounded-3xl font-bold uppercase bg-gradient-to-r from-orange-600 to-orange-700 hover:from-orange-700 hover:to-orange-800 text-white transition-all shadow-lg shadow-orange-900/20 border border-orange-600/30"
                >
                  Start Membership
                </button>
                <button 
                  onClick={() => onDirectPayment(plan)} 
                  className="w-full py-3 rounded-3xl font-semibold uppercase text-orange-200 bg-slate-800/80 hover:bg-slate-700/90 transition-all border border-orange-700/20 flex items-center justify-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  Quick Pay
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default Plans;