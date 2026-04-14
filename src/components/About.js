import React from 'react';
import { useNavigate } from 'react-router-dom';

function About() {
  const navigate = useNavigate();

  return (
    <section id="about" className="bg-gradient-to-b from-gray-900 via-gray-800 to-gray-900 py-24 px-4 sm:px-8 overflow-hidden">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-24">
          <h2 className="text-5xl sm:text-7xl font-black text-white uppercase italic tracking-tighter mb-6">
            Built for <span className="bg-gradient-to-r from-orange-700 to-orange-900 bg-clip-text text-transparent">Performance</span>
          </h2>
          <div className="w-32 h-1 bg-gradient-to-r from-orange-800 to-orange-900 mx-auto rounded-full"></div>
          <p className="mt-8 text-gray-400 font-semibold uppercase tracking-wider text-sm">
            Elite Engineering • Kovaipudur Studio
          </p>
        </div>

        {/* STRENGTH LAB */}
        <div className="mb-32">
          <div className="flex items-center gap-6 mb-12">
            <h3 className="text-4xl md:text-6xl font-black text-white uppercase italic tracking-tighter">
              01 <span className="bg-gradient-to-r from-orange-700 to-orange-900 bg-clip-text text-transparent">STRENGTH</span> LAB
            </h3>
            <div className="flex-1 h-[2px] bg-gradient-to-r from-orange-800 to-transparent"></div>
          </div>
          <button 
            onClick={() => navigate('/strength-lab')}
            className="w-full group relative h-[400px] md:h-[600px] rounded-2xl overflow-hidden border border-gray-700 shadow-2xl transition-all active:scale-[0.98] text-left bg-gray-800/50"
          >
            <img src="/gym1.jpeg" className="absolute inset-0 w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all duration-1000 scale-105 group-hover:scale-100 opacity-70 group-hover:opacity-100" alt="Strength Lab" />
            <div className="absolute inset-0 bg-gradient-to-t from-gray-900/90 via-gray-800/50 to-transparent"></div>
            <div className="absolute bottom-12 left-12">
              <h4 className="text-3xl md:text-5xl font-black text-white uppercase italic leading-none">View Full Strength Gallery</h4>
              <p className="text-orange-300 font-bold uppercase tracking-wider mt-4 text-sm">Click to Enter →</p>
            </div>
          </button>
        </div>

        {/* CARDIO ZONE */}
        <div>
          <div className="flex items-center justify-end gap-6 mb-12">
            <div className="flex-1 h-[2px] bg-gradient-to-l from-orange-800 to-transparent"></div>
            <h3 className="text-4xl md:text-6xl font-black text-white uppercase italic tracking-tighter text-right">
              CARDIO <span className="bg-gradient-to-r from-orange-700 to-orange-900 bg-clip-text text-transparent">ZONE</span> 02
            </h3>
          </div>
          <button 
            onClick={() => navigate('/cardio-zone')}
            className="w-full group relative h-[400px] md:h-[600px] rounded-2xl overflow-hidden border border-gray-700 shadow-2xl transition-all active:scale-[0.98] text-right bg-gray-800/50"
          >
            <img src="/gym2.jpeg" className="absolute inset-0 w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all duration-1000 scale-105 group-hover:scale-100 opacity-70 group-hover:opacity-100" alt="Cardio Zone" />
            <div className="absolute inset-0 bg-gradient-to-t from-gray-900/90 via-gray-800/50 to-transparent"></div>
            <div className="absolute bottom-12 right-12">
              <h4 className="text-3xl md:text-5xl font-black text-white uppercase italic leading-none">View Cardio Equipment</h4>
              <p className="text-orange-300 font-bold uppercase tracking-wider mt-4 text-sm">Click to Enter →</p>
            </div>
          </button>
        </div>
      </div>
    </section>
  );
}

export default About;