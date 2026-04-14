import React from 'react';

function Hero() {
  const scrollToSection = (sectionId) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section id="home" className="relative bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 text-white min-h-screen flex flex-col justify-center items-center text-center px-4 overflow-hidden">
      
      {/* BACKGROUND GRAPHIC ELEMENT */}
      <div className="absolute top-0 left-0 w-full h-full opacity-20 pointer-events-none">
        <img 
          src="https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&q=80" 
          alt="Gym Background" 
          className="w-full h-full object-cover"
        />
      </div>
      
      {/* BURNT GREY GRADIENT OVERLAY */}
      <div className="absolute inset-0 bg-gradient-to-b from-gray-900/60 via-gray-800/80 to-gray-900/90"></div>

      {/* SMOKEY BURNT ORANGE ACCENTS */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-orange-900/10 rounded-full blur-3xl"></div>
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-orange-800/8 rounded-full blur-3xl"></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-orange-700/5 rounded-full blur-2xl"></div>
      </div>

      <div className="relative z-10 max-w-5xl">
        <div className="mb-8">
          <span className="inline-block px-6 py-2 bg-gradient-to-r from-orange-800 to-orange-900 text-orange-100 font-bold tracking-wider uppercase text-sm rounded-full border border-orange-700/50 shadow-lg">
            Premium Fitness Studio • Kovaipudur
          </span>
        </div>
        
        <h1 className="text-5xl sm:text-6xl lg:text-8xl font-black mb-8 tracking-tight uppercase leading-tight">
          Forge Your <span className="bg-gradient-to-r from-orange-600 to-orange-800 bg-clip-text text-transparent drop-shadow-lg">Legend</span>
        </h1>

        <p className="text-lg sm:text-xl text-gray-300 mb-12 max-w-3xl mx-auto leading-relaxed font-medium">
          Step into Coimbatore's most elite Gym. <br className="hidden sm:block"/>
          Best in Class equipment. Expert guidance. Real results.
        </p>

        {/* INTERACTIVE BUTTON GROUP */}
        <div className="flex flex-col sm:flex-row gap-6 justify-center items-center w-full max-w-lg mx-auto sm:max-w-none">
          
          {/* PRIMARY BUTTON: START TRAINING */}
          <button
            onClick={() => scrollToSection('plans')}
            className="group relative w-full sm:w-auto overflow-hidden px-10 py-4 rounded-lg text-lg font-bold uppercase tracking-wide transition-all duration-300 active:scale-95 shadow-xl bg-gradient-to-r from-orange-800 to-orange-900 hover:from-orange-700 hover:to-orange-800 text-white border border-orange-700/50"
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px) scale(1.02)';
              e.currentTarget.style.boxShadow = '0 20px 40px rgba(154, 52, 18, 0.4)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0) scale(1)';
              e.currentTarget.style.boxShadow = '0 10px 30px rgba(154, 52, 18, 0.3)';
            }}
          >
            <span className="relative z-10 flex items-center justify-center gap-3">
              <svg className="w-5 h-5 group-hover:scale-110 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              Start Training
            </span>
          </button>

          {/* SECONDARY BUTTON: INQUIRY */}
          <button
            onClick={() => scrollToSection('inquiry')}
            className="group relative w-full sm:w-auto overflow-hidden px-10 py-4 rounded-lg text-lg font-bold uppercase tracking-wide text-orange-200 transition-all duration-300 active:scale-95 bg-gray-800/80 hover:bg-gray-700/80 border border-orange-700/30 hover:border-orange-600/50 backdrop-blur-sm"
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px) scale(1.02)';
              e.currentTarget.style.boxShadow = '0 15px 35px rgba(154, 52, 18, 0.2)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0) scale(1)';
              e.currentTarget.style.boxShadow = '0 8px 25px rgba(0, 0, 0, 0.3)';
            }}
          >
            <span className="relative z-10 flex items-center justify-center gap-3">
              <svg className="w-5 h-5 group-hover:rotate-12 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              Inquiry
            </span>
          </button>
          
        </div>
      </div>

      {/* BOTTOM SCROLL INDICATOR */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 opacity-50">
        <p className="text-[8px] font-black uppercase tracking-[0.5em] text-gray-500">Scroll</p>
        <div className="w-[1px] h-10 bg-gradient-to-b from-orange-600 to-transparent"></div>
      </div>

      <style>{`
        .hero-smoke-layer { position: absolute; border-radius: 50%; filter: blur(120px); opacity: .16; background: radial-gradient(circle at 40% 40%, rgba(234,88,12,0.28), transparent 56%); animation: heroSmokeDrift 24s ease-in-out infinite; }
        .hero-smoke-1 { width: 24rem; height: 24rem; top: 6%; left: -10%; }
        .hero-smoke-2 { width: 22rem; height: 22rem; top: 22%; right: -8%; background: radial-gradient(circle at 52% 48%, rgba(255,144,0,0.2), transparent 60%); animation-duration: 28s; }
        .hero-smoke-3 { width: 18rem; height: 18rem; bottom: 12%; left: 18%; background: radial-gradient(circle at 30% 40%, rgba(234,88,12,0.16), transparent 55%); animation-duration: 20s; }
        .hero-outline-ring { position: absolute; border-radius: 50%; border: 1px solid rgba(234,88,12,0.18); box-shadow: 0 0 120px rgba(234,88,12,0.12); opacity: .8; animation: heroRingRotate 20s linear infinite; }
        .hero-ring-1 { width: 34rem; height: 34rem; top: 6%; right: -12%; }
        .hero-ring-2 { width: 20rem; height: 20rem; bottom: 6%; right: 14%; animation-duration: 18s; }
        .hero-motion-stripe { position: absolute; width: 40rem; height: 1px; background: linear-gradient(90deg, transparent, rgba(234,88,12,0.22), transparent); opacity: .28; filter: blur(1px); animation: heroStripeSlide 10s ease-in-out infinite; }
        .hero-stripe-1 { top: 38%; left: -18%; transform: rotate(16deg); }
        .hero-stripe-2 { bottom: 22%; right: -25%; transform: rotate(-14deg); animation-duration: 12s; }
        .hero-smoke-layer, .hero-outline-ring, .hero-motion-stripe { pointer-events: none; }
        @keyframes heroSmokeDrift { 0%, 100% { transform: translate(0,0) scale(1); opacity: .16; } 25% { transform: translate(16px,-18px) scale(1.04); opacity: .18; } 50% { transform: translate(-14px,12px) scale(1.06); opacity: .14; } 75% { transform: translate(10px,8px) scale(1.02); opacity: .16; } }
        @keyframes heroRingRotate { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
        @keyframes heroStripeSlide { 0% { transform: translateX(0); opacity: .28; } 50% { transform: translateX(20px); opacity: .44; } 100% { transform: translateX(0); opacity: .28; } }
      `}</style>

    </section>
  );
}

export default Hero;