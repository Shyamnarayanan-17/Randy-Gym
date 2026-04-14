import React, { useState } from 'react';

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  // Helper function for smooth scrolling
  const scrollToSection = (e, id) => {
    e.preventDefault();
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
      setMenuOpen(false); // Close mobile menu after clicking
    }
  };

  return (
    <nav className="fixed top-0 left-0 w-full z-50 transition-all duration-300">
      {/* GLASSMORPHISM BACKGROUND */}
      <div className="absolute inset-0 bg-gradient-to-r from-gray-900/90 via-gray-800/90 to-gray-900/90 backdrop-blur-md border-b border-gray-700/50 pointer-events-none"></div>

      <div className="relative z-10 max-w-7xl mx-auto px-6 py-5 flex justify-between items-center">
        
        {/* MINIMALIST TEXT LOGO */}
        <a href="#home" onClick={(e) => scrollToSection(e, 'home')} className="flex flex-col group">
          <h1 className="text-2xl sm:text-3xl font-black text-white leading-none uppercase tracking-tighter group-hover:text-orange-400 transition-colors">
            RANDY <span className="bg-gradient-to-r from-orange-700 to-orange-900 bg-clip-text text-transparent group-hover:text-orange-300">FITNESS</span>
          </h1>
          <p className="text-xs text-gray-400 font-semibold tracking-wider uppercase mt-1">
            Studio Kovaipudur
          </p>
        </a>

        {/* Desktop Navigation */}
        <div className="hidden lg:flex items-center gap-8">
          {['About', 'Signup/Signin', 'Plans', 'BMI'].map(link => (
            link === 'Signup/Signin' ? (
              <a 
                key={link} 
                href="/profile"
                className="text-sm font-bold uppercase tracking-wide text-gray-300 hover:text-orange-400 transition-colors"
              >
                {link}
              </a>
            ) : (
              <a 
                key={link} 
                href={`#${link.toLowerCase()}`} 
                onClick={(e) => scrollToSection(e, link.toLowerCase())}
                className="text-sm font-bold uppercase tracking-wide text-gray-300 hover:text-orange-400 transition-colors"
              >
                {link}
              </a>
            )
          ))}
          <a 
            href="tel:6361746833" 
            className="bg-white text-black px-8 py-3 rounded-full text-xs font-black hover:bg-orange-600 hover:text-white transition uppercase tracking-widest"
          >
            Contact
          </a>
        </div>

        {/* Mobile Menu Button */}
        <button 
          onClick={() => setMenuOpen(!menuOpen)}
          className="lg:hidden text-white text-2xl"
        >
          {menuOpen ? '✕' : '☰'}
        </button>

        {/* Mobile Overlay */}
        {menuOpen && (
          <div className="absolute top-20 left-0 w-full bg-slate-950 border-b border-slate-900 p-10 lg:hidden flex flex-col gap-6 animate-in fade-in slide-in-from-top-4">
            {['About', 'Signup/Signin', 'Plans', 'BMI'].map(link => (
              link === 'Signup/Signin' ? (
                <a 
                  key={link} 
                  href="/profile"
                  className="text-2xl font-black text-white uppercase tracking-tighter hover:text-orange-600 italic"
                >
                  {link}
                </a>
              ) : (
                <a 
                  key={link} 
                  href={`#${link.toLowerCase()}`} 
                  onClick={(e) => scrollToSection(e, link.toLowerCase())}
                  className="text-2xl font-black text-white uppercase tracking-tighter hover:text-orange-600 italic"
                >
                  {link}
                </a>
              )
            ))}
          </div>
        )}
      </div>
    </nav>
  );
}

export default Navbar;