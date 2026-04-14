import React, { useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

const GalleryPage = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // Logic to switch titles based on the route
  const isCardio = location.pathname.includes('cardio');
  const title = isCardio ? "CARDIO" : "STRENGTH";
  const subtitle = isCardio ? "ZONE" : "LAB";

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Using your local images from the public folder
  const images = ["/gym1.jpeg", "/gym2.jpeg", "/gym3.jpeg", "/gym4.jpeg"];

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6 sm:p-12 selection:bg-orange-600 selection:text-white">
      
      {/* Back Button */}
      <button 
        onClick={() => navigate('/')} 
        className="mb-12 flex items-center gap-2.5 text-orange-600 font-black uppercase italic tracking-widest hover:text-white transition-all group"
      >
        <span className="transform group-hover:-translate-x-1 transition-transform">←</span>
        Back to Home
      </button>

      <div className="max-w-7xl mx-auto">
        <h1 className={`text-5xl md:text-8xl font-black uppercase italic tracking-tighter mb-16 ${isCardio ? 'text-right' : 'text-left'}`}>
          {title} <span className="text-orange-600 underline decoration-slate-900">{subtitle}</span>
        </h1>

        {/* FULL COLOR IMAGE GRID */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-10">
          {images.map((img, i) => (
            <div key={i} className="relative h-[300px] sm:h-[450px] rounded-[2.5rem] overflow-hidden border border-slate-900 shadow-2xl group">
              
              <img 
                src={img} 
                alt={`Randy Gym Equipment ${i + 1}`} 
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-1000" 
                // Fallback image in case local files are not found
                onError={(e) => { e.target.src = "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=800"; }}
              />
              
              {/* Subtle overlay for text readability, no color filters */}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/40 via-transparent to-transparent"></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default GalleryPage;