import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const CardioGallery = () => {
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const images = ["/gym1.jpeg", "/gym2.jpeg", "/gym3.jpeg", "/gym4.jpeg"];

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6 sm:p-12 selection:bg-orange-600 selection:text-white">
      <button 
        onClick={() => navigate('/')} 
        className="mb-12 flex items-center gap-2 text-orange-600 font-black uppercase italic tracking-widest hover:text-white transition-all group"
      >
        <span className="transform group-hover:-translate-x-1 transition-transform">←</span>
        Back to Home
      </button>

      <div className="max-w-7xl mx-auto">
        <h1 className="text-5xl md:text-8xl font-black uppercase italic tracking-tighter mb-12 text-right">
          Cardio <span className="text-orange-600 underline decoration-slate-900">Zone</span>
        </h1>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {images.map((img, i) => (
            <div key={i} className="h-[400px] rounded-[3rem] overflow-hidden border border-slate-900 shadow-2xl group relative">
              <img 
                src={img} 
                alt={`Cardio Equipment ${i + 1}`} 
                // REMOVED GRAYSCALE: Images are now full color by default
                className="w-full h-full object-cover transition-all duration-700 scale-105 group-hover:scale-100" 
                onError={(e) => { e.target.src = "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?q=80&w=800"; }}
              />
              {/* Subtle dark overlay to make the white text/border pop, but keeps the image colors true */}
              <div className="absolute inset-0 bg-slate-950/10 group-hover:bg-transparent transition-colors"></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default CardioGallery;