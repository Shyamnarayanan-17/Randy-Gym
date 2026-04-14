import React, { useEffect, useState } from 'react';

const Preloader = () => {
  const [show, setShow] = useState(true);

  useEffect(() => {
    // The logo will spin for 1 seconds then fade out
    const timer = setTimeout(() => {
      setShow(false);
    }, 1000);
    return () => clearTimeout(timer);
  }, []);

  if (!show) return null;

  return (
    <div className="fixed inset-0 z-[9999] bg-slate-950 flex flex-col items-center justify-center transition-all duration-1000">
      <div className="relative flex items-center justify-center">
        
        {/* The Spinning Outer Ring - Pure Orange-600 */}
        <div className="absolute w-48 h-48 border-[3px] border-orange-600/10 border-t-orange-600 rounded-full animate-spin"></div>
        
        {/* YOUR LOGO IMAGE - Spinning and Pulsing in Full Color */}
        <div className="z-10 animate-pulse">
          <img 
            src="/clean-logo.png" 
            alt="Randy Gym Logo" 
            className="w-32 h-32 object-contain drop-shadow-[0_0_15px_rgba(234,88,12,0.4)]"
            // If the logo.png is missing, it shows your brand text as fallback
            onError={(e) => { e.target.style.display = 'none'; }}
          />
        </div>
      </div>

      {/* Brand Label under the logo */}
      <div className="mt-12 text-center">
        <h2 className="text-xl font-black uppercase italic tracking-[0.4em] text-white">
          RANDY <span className="text-orange-600">GYM</span>
        </h2>
        <div className="w-full h-[1px] bg-gradient-to-r from-transparent via-orange-600 to-transparent mt-2 opacity-50"></div>
        <p className="text-gray-600 text-[10px] uppercase font-bold tracking-widest mt-4 animate-bounce">
          Loading...
        </p>
      </div>
    </div>
  );
};

export default Preloader;