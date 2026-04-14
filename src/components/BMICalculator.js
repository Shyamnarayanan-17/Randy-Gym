import React, { useState } from 'react';

function BMICalculator() {
  const [formData, setFormData] = useState({
    age: '',
    gender: '',
    height: '',
    weight: ''
  });

  const [bmi, setBmi] = useState(null);
  const [category, setCategory] = useState('');
  const [nutrients, setNutrients] = useState(null);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const calculateBMI = () => {
    const { age, gender, height, weight } = formData;

    if (!age || !gender || !height || !weight) {
      alert('Please fill in all fields');
      return;
    }

    const heightM = height / 100;
    const weightKg = parseFloat(weight);
    const bmiValue = weightKg / (heightM * heightM);
    const finalBmi = bmiValue.toFixed(1);
    setBmi(finalBmi);

    let bmiCategory = '';
    if (bmiValue < 18.5) bmiCategory = 'Underweight';
    else if (bmiValue < 25) bmiCategory = 'Normal weight';
    else if (bmiValue < 30) bmiCategory = 'Overweight';
    else bmiCategory = 'Obese';
    setCategory(bmiCategory);

    // Nutrient Calculation Logic
    let bmr = gender === 'male' 
      ? (10 * weightKg) + (6.25 * height) - (5 * parseInt(age)) + 5
      : (10 * weightKg) + (6.25 * height) - (5 * parseInt(age)) - 161;

    const tdee = bmr * 1.2;
    let targetCalories = bmiValue < 18.5 ? tdee + 500 : bmiValue < 25 ? tdee : tdee - 500;

    const proteinG = weightKg * 1.6;
    const carbsG = (targetCalories * 0.5) / 4;
    const fatG = (targetCalories * 0.3) / 9;

    setNutrients({
      calories: Math.round(targetCalories),
      protein: Math.round(proteinG),
      carbs: Math.round(carbsG),
      fat: Math.round(fatG)
    });
  };

  // PROFESSIONAL UI RETURN
  return (
    <section id="bmi" className="bg-gradient-to-b from-gray-800 to-gray-900 py-24 px-4 sm:px-8 border-y border-gray-700">
      <div className="max-w-6xl mx-auto">
        <div className="grid lg:grid-cols-2 gap-16 items-center">
          <div>
            <h2 className="text-4xl font-black text-white uppercase italic mb-6">
              KNOW YOUR <span className="bg-gradient-to-r from-orange-700 to-orange-900 bg-clip-text text-transparent">NUMBERS</span>
            </h2>
            <p className="text-gray-300 mb-10 leading-relaxed">
              Your transformation starts with data. Use our precision calculator to determine your 
              BMI and receive a customized macronutrient guide built for your goals in Kovaipudur.
            </p>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-semibold text-gray-300 uppercase">Age</label>
                <input 
                  type="number" name="age" value={formData.age} onChange={handleInputChange}
                  className="w-full bg-gray-700/50 border border-gray-600 p-4 rounded-lg text-white outline-none focus:border-orange-500 focus:bg-gray-600/50 transition-all placeholder-gray-500"
                  placeholder="Years"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-gray-300 uppercase">Gender</label>
                <select 
                  name="gender" value={formData.gender} onChange={handleInputChange}
                  className="w-full bg-gray-700/50 border border-gray-600 p-4 rounded-lg text-white outline-none focus:border-orange-500 focus:bg-gray-600/50 transition-all"
                >
                  <option value="" className="bg-gray-800">Select</option>
                  <option value="male" className="bg-gray-800">Male</option>
                  <option value="female" className="bg-gray-800">Female</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-gray-300 uppercase">Height (cm)</label>
                <input 
                  type="number" name="height" value={formData.height} onChange={handleInputChange}
                  className="w-full bg-gray-700/50 border border-gray-600 p-4 rounded-lg text-white outline-none focus:border-orange-500 focus:bg-gray-600/50 transition-all placeholder-gray-500"
                  placeholder="cm"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-semibold text-gray-300 uppercase">Weight (kg)</label>
                <input 
                  type="number" name="weight" value={formData.weight} onChange={handleInputChange}
                  className="w-full bg-gray-700/50 border border-gray-600 p-4 rounded-lg text-white outline-none focus:border-orange-500 focus:bg-gray-600/50 transition-all placeholder-gray-500"
                  placeholder="kg"
                />
              </div>
            </div>
            <button 
              onClick={calculateBMI}
              className="w-full mt-6 bg-gradient-to-r from-orange-800 to-orange-900 hover:from-orange-700 hover:to-orange-800 py-4 rounded-lg font-bold uppercase tracking-wide transition-all shadow-lg border border-orange-700/50"
            >
              Generate My Report
            </button>
          </div>

          <div className="relative">
            {bmi ? (
              <div className="bg-gradient-to-br from-gray-800 to-gray-900 border border-gray-600 p-10 rounded-2xl text-center shadow-2xl relative z-10">
                <span className="text-gray-400 text-sm font-semibold uppercase mb-2 block tracking-wide">Your BMI Score</span>
                <div className="text-7xl font-black bg-gradient-to-r from-orange-600 to-orange-800 bg-clip-text text-transparent mb-4">{bmi}</div>
                <div className="inline-block px-6 py-2 bg-orange-900/20 text-orange-300 rounded-full font-semibold uppercase tracking-wide text-sm mb-8 border border-orange-700/30">
                  {category}
                </div>
                
                <div className="grid grid-cols-3 gap-4 border-t border-gray-600 pt-8">
                  <div>
                    <div className="text-xl font-bold text-white">{nutrients?.protein}g</div>
                    <div className="text-sm text-gray-400 uppercase font-semibold">Protein</div>
                  </div>
                  <div>
                    <div className="text-xl font-bold text-white">{nutrients?.carbs}g</div>
                    <div className="text-sm text-gray-400 uppercase font-semibold">Carbs</div>
                  </div>
                  <div>
                    <div className="text-xl font-bold text-white">{nutrients?.fat}g</div>
                    <div className="text-sm text-gray-400 uppercase font-semibold">Fats</div>
                  </div>
                </div>
                <div className="mt-6 text-orange-300 font-semibold text-lg">
                   Daily Goal: {nutrients?.calories} kcal
                </div>
              </div>
            ) : (
              <div className="h-96 border-2 border-dashed border-gray-600 rounded-2xl flex items-center justify-center text-gray-500 text-center px-10">
                Enter your details to generate your performance report
              </div>
            )}
            <div className="absolute -top-10 -right-10 w-64 h-64 bg-orange-800/10 rounded-full blur-3xl"></div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default BMICalculator;