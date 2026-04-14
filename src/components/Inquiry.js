import React from 'react';

function Inquiry() {
  return (
    <section id="inquiry" className="bg-gradient-to-b from-gray-800 to-gray-900 py-20 px-6 border-t border-gray-700">
      <div className="max-w-7xl mx-auto">
        <h2 className="text-4xl font-black text-white uppercase italic mb-12 border-l-8 border-orange-700 pl-6">
          Direct <span className="bg-gradient-to-r from-orange-700 to-orange-900 bg-clip-text text-transparent">Inquiry</span>
        </h2>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* PHONE CARD */}
          <a href="tel:6361746833" className="bg-gradient-to-br from-gray-800 to-gray-900 p-8 rounded-2xl hover:from-orange-900 hover:to-orange-800 transition-all duration-300 group border border-gray-700 hover:border-orange-600 shadow-lg">
            <p className="text-xs font-bold text-gray-400 group-hover:text-orange-200 uppercase tracking-wider mb-2">Call Us Now</p>
            <p className="text-2xl font-black text-white group-hover:text-orange-100">+91 63617 46833</p>
          </a>

          {/* EMAIL CARD */}
          <a href="mailto:support@randygym.com" className="bg-gradient-to-br from-gray-800 to-gray-900 p-8 rounded-2xl hover:from-orange-900 hover:to-orange-800 transition-all duration-300 group border border-gray-700 hover:border-orange-600 shadow-lg">
            <p className="text-xs font-bold text-gray-400 group-hover:text-orange-200 uppercase tracking-wider mb-2">Email Support</p>
            <p className="text-xl font-black text-white group-hover:text-orange-100 underline">support@randygym.com</p>
          </a>

          {/* MAPS CARD */}
          <a 
            href="https://www.google.com/maps/search/?api=1&query=Randy+Fitness+Studio+Kovaipudur" 
            target="_blank" 
            rel="noreferrer" 
            className="bg-gradient-to-br from-gray-800 to-gray-900 p-8 rounded-2xl border-2 border-orange-700/50 hover:border-orange-600 hover:from-orange-900/20 hover:to-orange-800/20 transition-all duration-300 group shadow-lg"
          >
            <p className="text-xs font-bold text-orange-400 group-hover:text-orange-300 uppercase tracking-wider mb-2">Visit Studio</p>
            <p className="text-xl font-black text-white group-hover:text-orange-100">Kovaipudur, Coimbatore</p>
          </a>
        </div>
      </div>
    </section>
  );
}

export default Inquiry;