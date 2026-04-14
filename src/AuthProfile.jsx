import React, { useState, useEffect, useMemo, useRef } from 'react';
import { auth, db } from './firebase';
import { RecaptchaVerifier, signInWithPhoneNumber, onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, setDoc, getDoc, updateDoc, collection, query, where, getDocs, addDoc, serverTimestamp } from 'firebase/firestore';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';

const AuthProfile = () => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [confirmationResult, setConfirmationResult] = useState(null);

  const [phoneNumber, setPhoneNumber] = useState('');
  const [otp, setOtp] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  
  // Logic Steps: "landing" (Choice) → "signup-form" → "otp" → "done"
  // OR "signin" → "otp" → "done"
  const [mode, setMode] = useState("landing"); 
  
  // Dashboard states
  const [dashboardView, setDashboardView] = useState('overview'); // 'overview', 'biodata', 'goals', 'diet', 'workout', 'membership'
  const [selectedGoal, setSelectedGoal] = useState('muscle-gain');
  const [dietPlan, setDietPlan] = useState(null);
  const [workoutPlan, setWorkoutPlan] = useState(null);
  const [editMode, setEditMode] = useState(false);
  const [editMessage, setEditMessage] = useState('');
  const [editFormData, setEditFormData] = useState({});

  // New states for notifications and membership
  const [notification, setNotification] = useState(null);
  const [membershipData, setMembershipData] = useState(null);
  const [renewalLoading, setRenewalLoading] = useState(false);

  // Workout preferences states
  const [workoutIntensity, setWorkoutIntensity] = useState('medium');
  const [workoutDuration, setWorkoutDuration] = useState('60');
  const [workoutFrequency, setWorkoutFrequency] = useState('4');
  const [equipmentAccess, setEquipmentAccess] = useState('full');

  // Profile picture states
  const [profilePictureUrl, setProfilePictureUrl] = useState(null);
  const [uploadingPicture, setUploadingPicture] = useState(false);
  const fileInputRef = useRef(null);

  const normalizePhoneNumber = (value) => {
    const digits = (value || '').toString().replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) return digits.slice(-10);
    if (digits.length === 11 && digits.startsWith('0')) return digits.slice(-10);
    if (digits.length === 10) return digits;
    return digits;
  };

  const [formData, setFormData] = useState({
    name: '', email: '', age: '', gender: 'Male',
    weight: '', height: '', goal: 'Build Muscle', diet: 'Veg', mealPreferences: 'Normal'
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        const docRef = doc(db, "users", currentUser.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          setUser(data);
          setFormData(data);
          setSelectedGoal(data.primaryGoal || 'muscle-gain');
          setDietPlan(data.dietPlan || null);
          setWorkoutPlan(data.workoutPlan || null);
          setProfilePictureUrl(data.profilePictureUrl || null);
          setMode("done");
        } else {
          setMode("signup-form");
        }
      } else {
        setMode("landing");
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Load membership data
  useEffect(() => {
    const loadMembershipData = async () => {
      if (auth.currentUser) {
        try {
          const ordersRef = collection(db, "orders");
          const profilePhone = user?.phone || auth.currentUser?.phoneNumber || '';
          const normalizedPhone = normalizePhoneNumber(profilePhone);
          const searchPhones = Array.from(new Set([
            normalizedPhone,
            normalizedPhone ? `+91${normalizedPhone}` : ''
          ].filter(Boolean)));

          const q = searchPhones.length > 1
            ? query(ordersRef, where("customerPhone", "in", searchPhones))
            : query(ordersRef, where("customerPhone", "==", searchPhones[0] || ""));

          const querySnapshot = await getDocs(q);

          if (!querySnapshot.empty) {
            const ordersWithDates = querySnapshot.docs.map(doc => {
              const order = { id: doc.id, ...doc.data() };
              const createdAt = order.createdAt?.toDate?.() || new Date(order.createdAt || 0);
              const paymentDate = order.paymentDate?.toDate?.() || new Date(order.paymentDate || createdAt);
              const startDate = order.membershipStartDate?.toDate?.() || new Date(order.membershipStartDate || paymentDate);
              const planName = order.planDetails || '';

              let planDurationDays = 30;
              if (planName.includes('1 Year')) planDurationDays = 365;
              else if (planName.includes('6 Month')) planDurationDays = 180;
              else if (planName.includes('3 Month')) planDurationDays = 90;
              else if (planName.includes('1 Month')) planDurationDays = 30;

              const expiryDate = order.membershipExpiryDate?.toDate?.() || new Date(startDate.getTime() + planDurationDays * 24 * 60 * 60 * 1000);
              const now = new Date();
              const isActive = now >= startDate && now < expiryDate;
              const daysLeft = Math.max(0, Math.ceil((expiryDate.getTime() - now.getTime()) / (1000 * 3600 * 24)));

              return {
                ...order,
                createdAt,
                paymentDate,
                membershipStartDate: startDate,
                expiryDate,
                planDurationDays,
                isActive,
                daysLeft,
                planName
              };
            });

            const currentActiveOrder = ordersWithDates
              .filter(order => order.isActive)
              .sort((a, b) => b.expiryDate - a.expiryDate)[0];

            const nextScheduledOrder = ordersWithDates
              .filter(order => new Date() < order.membershipStartDate)
              .sort((a, b) => a.membershipStartDate - b.membershipStartDate)[0];

            const displayOrder = currentActiveOrder || nextScheduledOrder || ordersWithDates.sort((a, b) => b.createdAt - a.createdAt)[0];
            setMembershipData(displayOrder);
          } else {
            // No orders found
            setMembershipData(null);
          }
        } catch (error) {
          console.error("Error loading membership data:", error);
          setMembershipData(null);
        }
      }
    };

    if (user) {
      loadMembershipData();
    }
  }, [user]);

  // Profile picture upload function
  const handleProfilePictureUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      alert('Please select a valid image file');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      alert('File size must be less than 5MB');
      return;
    }

    setUploadingPicture(true);

    try {
      const storage = getStorage();
      const storageRef = ref(storage, `profile-pictures/${auth.currentUser.uid}/${file.name}`);
      
      // Upload file
      await uploadBytes(storageRef, file);
      
      // Get download URL
      const downloadURL = await getDownloadURL(storageRef);
      
      // Update user profile in Firestore
      await updateDoc(doc(db, "users", auth.currentUser.uid), { 
        profilePictureUrl: downloadURL
      });
      
      // Update local state
      setProfilePictureUrl(downloadURL);
      setUser({...user, profilePictureUrl: downloadURL});
      
      setNotification({
        type: 'success',
        message: '✅ Profile picture updated successfully!'
      });
      setTimeout(() => setNotification(null), 3000);
      
    } catch (error) {
      console.error('Error uploading profile picture:', error);
      setNotification({
        type: 'error',
        message: '❌ Failed to upload profile picture. Please try again.'
      });
      setTimeout(() => setNotification(null), 3000);
    } finally {
      setUploadingPicture(false);
    }
  };

  // --- SAVE EDITED PROFILE ---
  const saveProfileChanges = async () => {
    try {
      const updaterData = { ...formData, ...editFormData };
      
      // Validation
      if (!updaterData.name || !updaterData.email || !updaterData.age || !updaterData.height || !updaterData.weight) {
        setEditMessage('❌ Please fill all fields');
        return;
      }

      if (isNaN(updaterData.age) || isNaN(updaterData.height) || isNaN(updaterData.weight)) {
        setEditMessage('❌ Age, Height, and Weight must be numbers');
        return;
      }

      // Update Firestore
      await updateDoc(doc(db, "users", auth.currentUser.uid), updaterData);
      
      // Update local state
      setFormData(updaterData);
      setUser(updaterData);
      setEditMode(false);
      setEditFormData({});
      setEditMessage('✅ Profile updated successfully!');
      
      // Clear message after 3 seconds
      setTimeout(() => setEditMessage(''), 3000);
    } catch (err) {
      setEditMessage('❌ Error updating profile: ' + err.message);
    }
  };

  // --- RECAPTCHA SETUP ---
  const setupRecaptcha = () => {
    if (!window.recaptchaVerifier) {
      window.recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', { size: 'invisible' });
    }
  };

  // --- AI DIET GENERATOR ---
  const generateDietPlan = async () => {
    const { age, weight, height, gender, goal, diet, mealPreferences } = formData;

    if (!age || !weight || !height) {
      alert("Please fill in age, weight, and height in bio data");
      return;
    }

    // Show loading notification
    setNotification({
      type: 'loading',
      message: '🍽️ Generating your personalized diet plan...'
    });

    try {
      // Calculate BMR (Basal Metabolic Rate)
      let bmr;
      if (gender === 'Male') {
        bmr = 88.362 + (13.397 * weight) + (4.799 * height) - (5.677 * age);
      } else {
        bmr = 447.593 + (9.247 * weight) + (3.098 * height) - (4.330 * age);
      }

      // Activity multiplier
      let tdee = bmr * 1.55; // Moderate activity

      // Goal-based calorie adjustment
      let calories = tdee;
      if (selectedGoal === 'fat-loss') {
        calories = tdee - 500; // 500 cal deficit
      } else if (selectedGoal === 'muscle-gain') {
        calories = tdee + 300; // 300 cal surplus
      } else if (selectedGoal === 'bodybuilding') {
        calories = tdee + 400; // 400 cal surplus
      }

      // Enhanced macro calculations with more precision
      let macros = {};
      let waterIntake = 0;
      let mealFrequency = 0;

      if (selectedGoal === 'fat-loss') {
        macros.protein = Math.round(weight * 2.2); // 2.2g per kg for fat loss
        macros.fat = Math.round((calories * 0.25) / 9); // 25% of calories from fat
        macros.carbs = Math.round((calories - (macros.protein * 4) - (macros.fat * 9)) / 4);
        waterIntake = Math.round(weight * 35); // 35ml per kg
        mealFrequency = 5; // 5 meals for better metabolism
      } else if (selectedGoal === 'muscle-gain') {
        macros.protein = Math.round(weight * 2.0); // 2.0g per kg for muscle gain
        macros.fat = Math.round((calories * 0.30) / 9); // 30% of calories from fat
        macros.carbs = Math.round((calories - (macros.protein * 4) - (macros.fat * 9)) / 4);
        waterIntake = Math.round(weight * 40); // 40ml per kg
        mealFrequency = 6; // 6 meals for muscle building
      } else if (selectedGoal === 'bodybuilding') {
        macros.protein = Math.round(weight * 2.2); // 2.2g per kg for bodybuilding
        macros.fat = Math.round((calories * 0.25) / 9); // 25% of calories from fat
        macros.carbs = Math.round((calories - (macros.protein * 4) - (macros.fat * 9)) / 4);
        waterIntake = Math.round(weight * 45); // 45ml per kg
        mealFrequency = 6; // 6 meals with precise timing
      }

      // Enhanced meal options with specific quantities and budget-friendly options
      const mealOptions = {
        breakfast: {
          veg: [
            { name: 'Oats Porridge', quantity: '50g oats + 200ml milk + 1 banana + 20g almonds', calories: 450 },
            { name: 'Egg White Scramble', quantity: '4 egg whites + 2 slices whole wheat bread + 100g spinach', calories: 320 },
            { name: 'Greek Yogurt Bowl', quantity: '200g Greek yogurt + 30g granola + mixed berries', calories: 380 },
            { name: 'Moong Dal Cheela', quantity: '100g moong dal batter + 50g paneer + green chutney', calories: 350 },
            { name: 'Vegetable Poha', quantity: '100g poha + 50g peas + 1 boiled egg', calories: 380 },
            { name: 'Budget Option: Bread & Banana', quantity: '4 slices bread + 2 bananas + 1 glass milk', calories: 420 }
          ],
          nonveg: [
            { name: 'Chicken Omelette', quantity: '2 whole eggs + 100g chicken breast + 2 toast slices', calories: 480 },
            { name: 'Grilled Chicken & Eggs', quantity: '150g grilled chicken + 2 boiled eggs + 1 apple', calories: 520 },
            { name: 'Fish & Veggie Scramble', quantity: '100g fish + 2 egg whites + mixed vegetables', calories: 380 },
            { name: 'Turkey Bacon & Eggs', quantity: '100g turkey bacon + 3 egg whites + 1 orange', calories: 420 },
            { name: 'Budget Option: Egg Sandwich', quantity: '2 eggs + 2 bread slices + 50g chicken', calories: 380 }
          ]
        },
        lunch: {
          veg: [
            { name: 'Brown Rice & Dal', quantity: '150g brown rice + 100g moong dal + 200g mixed vegetables', calories: 550 },
            { name: 'Quinoa Salad Bowl', quantity: '100g quinoa + 150g chickpeas + cucumber + tomato', calories: 480 },
            { name: 'Roti & Vegetable Curry', quantity: '2 whole wheat rotis + 200g mixed vegetable curry + 50g yogurt', calories: 520 },
            { name: 'Paneer Tikka Masala', quantity: '150g paneer + 100g brown rice + 150g vegetables', calories: 580 },
            { name: 'Chickpea Curry', quantity: '200g chickpeas + 100g rice + 100g spinach', calories: 520 },
            { name: 'Budget Option: Rice & Potato', quantity: '200g rice + 200g potato curry + 50g dal', calories: 480 }
          ],
          nonveg: [
            { name: 'Grilled Chicken Rice', quantity: '150g chicken breast + 150g brown rice + 200g broccoli', calories: 620 },
            { name: 'Fish Curry & Rice', quantity: '150g fish + 150g rice + 100g vegetables', calories: 580 },
            { name: 'Turkey Stir Fry', quantity: '150g turkey + 100g quinoa + mixed vegetables', calories: 550 },
            { name: 'Chicken Salad Bowl', quantity: '150g chicken + 100g sweet potato + greens', calories: 520 },
            { name: 'Budget Option: Egg Curry Rice', quantity: '2 eggs + 150g rice + 100g vegetables', calories: 480 }
          ]
        },
        snack: {
          veg: [
            { name: 'Protein Shake', quantity: '1 scoop plant protein + 300ml almond milk + 1 apple', calories: 280 },
            { name: 'Greek Yogurt & Nuts', quantity: '150g Greek yogurt + 20g almonds + 1 pear', calories: 320 },
            { name: 'Fruit & Nut Mix', quantity: '1 apple + 20g walnuts + 10g pumpkin seeds', calories: 280 },
            { name: 'Cottage Cheese', quantity: '150g paneer + cucumber slices + black pepper', calories: 220 },
            { name: 'Sprouts Salad', quantity: '100g mixed sprouts + lemon + spices', calories: 180 },
            { name: 'Budget Option: Banana & Milk', quantity: '2 bananas + 200ml milk', calories: 250 }
          ],
          nonveg: [
            { name: 'Whey Protein Shake', quantity: '1 scoop whey + 300ml water + 1 banana', calories: 280 },
            { name: 'Chicken Breast', quantity: '100g grilled chicken + cucumber', calories: 165 },
            { name: 'Tuna Salad', quantity: '100g tuna + lettuce + tomato', calories: 200 },
            { name: 'Egg Whites', quantity: '4 egg whites + pinch of salt', calories: 68 },
            { name: 'Budget Option: Boiled Egg', quantity: '2 boiled eggs + 1 apple', calories: 180 }
          ]
        },
        dinner: {
          veg: [
            { name: 'Vegetable Stir Fry', quantity: '200g mixed vegetables + 100g tofu + 50g rice', calories: 380 },
            { name: 'Dal & Vegetable', quantity: '100g dal + 200g vegetables + 1 roti', calories: 420 },
            { name: 'Paneer Curry', quantity: '150g paneer + 100g rice + 150g vegetables', calories: 520 },
            { name: 'Rajma & Rice', quantity: '150g rajma + 100g rice + salad', calories: 480 },
            { name: 'Vegetable Soup & Bread', quantity: '300ml vegetable soup + 2 bread slices', calories: 320 },
            { name: 'Budget Option: Rice & Curry', quantity: '150g rice + 150g vegetable curry', calories: 380 }
          ],
          nonveg: [
            { name: 'Grilled Fish & Veggies', quantity: '150g fish + 200g vegetables + 50g quinoa', calories: 450 },
            { name: 'Chicken Curry', quantity: '150g chicken + 100g rice + 100g vegetables', calories: 520 },
            { name: 'Turkey Stir Fry', quantity: '150g turkey + mixed vegetables + 50g rice', calories: 420 },
            { name: 'Egg Curry', quantity: '2 eggs + 150g vegetables + 1 roti', calories: 380 },
            { name: 'Budget Option: Chicken & Rice', quantity: '100g chicken + 150g rice + 50g dal', calories: 450 }
          ]
        }
      };

      // Select meals based on preferences
      const getRandomMeals = (mealType) => {
        const options = mealOptions[mealType][diet === 'Veg' || diet === 'Both' ? 'veg' : 'nonveg'];
        const shuffled = [...options].sort(() => 0.5 - Math.random());
        return shuffled.slice(0, 2); // Return 2 options for variety
      };

      const plan = {
        calories: Math.round(calories),
        protein: macros.protein,
        fat: macros.fat,
        carbs: macros.carbs,
        waterIntake: waterIntake,
        mealFrequency: mealFrequency,
        goal: selectedGoal,
        meals: {
          breakfast: getRandomMeals('breakfast'),
          lunch: getRandomMeals('lunch'),
          snack: getRandomMeals('snack'),
          dinner: getRandomMeals('dinner')
        },
        nutritionTips: selectedGoal === 'fat-loss'
          ? [
            'Drink minimum 3.5L water daily for optimal metabolism',
            'Include fiber-rich foods for satiety (vegetables, whole grains)',
            'Eat protein in every meal to preserve muscle mass',
            'Avoid processed foods and sugary drinks',
            'Practice mindful eating - eat slowly and stop when 80% full',
            'Include healthy fats like nuts, seeds, and avocados',
            'Meal timing: Eat every 3-4 hours to maintain energy',
            'Budget tip: Buy seasonal vegetables and plan meals weekly'
          ]
          : selectedGoal === 'muscle-gain'
          ? [
            'Drink 4L+ water daily for muscle recovery and performance',
            'Consume protein within 30-60 minutes post-workout',
            'Include complex carbs for sustained energy during workouts',
            'Eat 300-500 calories surplus for steady muscle gain',
            'Focus on whole foods: lean meats, whole grains, healthy fats',
            'Meal timing: 6 meals spaced 3-4 hours apart',
            'Include healthy fats for hormone production (nuts, olive oil)',
            'Budget tip: Buy chicken in bulk and cook in batches'
          ]
          : [
            'Drink 4.5L+ water daily for peak performance',
            'Precise macro tracking essential for bodybuilding',
            'Meal timing critical: Eat every 2-3 hours',
            'Include slow-digesting carbs for sustained energy',
            'Focus on nutrient-dense foods for muscle recovery',
            'Post-workout nutrition: Protein + carbs within 30 minutes',
            'Track body measurements weekly, not just weight',
            'Budget tip: Invest in quality proteins and whole grains'
          ],
        generatedAt: new Date().toISOString()
      };

      setDietPlan(plan);

      // Save to database
      if (user) {
        await updateDoc(doc(db, "users", auth.currentUser.uid), {
          dietPlan: plan,
          primaryGoal: selectedGoal
        });
      }

      // Show success notification and redirect
      setNotification({
        type: 'success',
        message: '✅ Professional diet plan created successfully! Redirecting to diet section...'
      });

      // Redirect to diet tab after 2 seconds
      setTimeout(() => {
        setDashboardView('diet');
        setNotification(null);
      }, 2000);

    } catch (error) {
      console.error('Diet plan generation error:', error);
      setNotification({
        type: 'error',
        message: '❌ Failed to generate diet plan. Please try again.'
      });
      setTimeout(() => setNotification(null), 3000);
    }
  };

  // --- AI WORKOUT GENERATOR ---
  const generateWorkoutPlan = async () => {
    const { age, weight, height, gender, goal } = formData;

    if (!age || !weight || !height) {
      alert("Please fill in age, weight, and height in bio data");
      return;
    }

    // Show loading notification
    setNotification({
      type: 'loading',
      message: '💪 Generating your personalized workout plan...'
    });

    try {
      // Calculate workout parameters based on preferences
      const duration = parseInt(workoutDuration);
      const frequency = parseInt(workoutFrequency);

      // Adjust intensity based on user selection and goal
      let adjustedIntensity = workoutIntensity;
      if (selectedGoal === 'fat-loss' && workoutIntensity === 'low') {
        adjustedIntensity = 'medium'; // Fat loss needs some intensity
      }
      if (selectedGoal === 'bodybuilding' && workoutIntensity === 'low') {
        adjustedIntensity = 'high'; // Bodybuilding requires high intensity
      }

      // Generate workout plan based on all preferences
      const workoutOptions = generateWorkoutByPreferences(
        selectedGoal,
        adjustedIntensity,
        duration,
        frequency,
        equipmentAccess
      );

      const plan = {
        ...workoutOptions,
        goal: selectedGoal,
        intensity: adjustedIntensity,
        duration: duration,
        frequency: frequency,
        equipmentAccess: equipmentAccess,
        generatedAt: new Date().toISOString(),
        estimatedCaloriesBurn: calculateWorkoutCalories(selectedGoal, adjustedIntensity, duration),
        recoveryTips: getRecoveryTips(selectedGoal, adjustedIntensity),
        progressionPlan: getProgressionPlan(selectedGoal, adjustedIntensity)
      };

      setWorkoutPlan(plan);

      // Save to database
      if (user) {
        await updateDoc(doc(db, "users", auth.currentUser.uid), {
          workoutPlan: plan,
          primaryGoal: selectedGoal
        });
      }

      // Show success notification and redirect
      setNotification({
        type: 'success',
        message: '✅ Professional workout plan created successfully! Redirecting to workout section...'
      });

      // Redirect to workout tab after 2 seconds
      setTimeout(() => {
        setDashboardView('workout');
        setNotification(null);
      }, 2000);

    } catch (error) {
      console.error('Workout plan generation error:', error);
      setNotification({
        type: 'error',
        message: '❌ Failed to generate workout plan. Please try again.'
      });
      setTimeout(() => setNotification(null), 3000);
    }
  };

  // Helper function to generate workouts based on preferences
  const generateWorkoutByPreferences = (goal, intensity, duration, frequency, equipment) => {
    const baseWorkouts = {
      'fat-loss': {
        low: {
          focus: 'Steady State Cardio & Light Strength',
          exercises: [
            { name: 'Walking/Brisk Walking', sets: 1, reps: `${Math.min(duration, 60)} min`, rest: 'None' },
            { name: 'Bodyweight Squats', sets: 3, reps: 15, rest: '60 sec' },
            { name: 'Push-ups (Modified)', sets: 3, reps: 8, rest: '90 sec' },
            { name: 'Plank', sets: 3, reps: '30 sec', rest: '60 sec' }
          ]
        },
        medium: {
          focus: 'HIIT & Functional Training',
          exercises: [
            { name: 'Burpees', sets: 4, reps: 10, rest: '45 sec' },
            { name: 'Mountain Climbers', sets: 4, reps: '30 sec', rest: '30 sec' },
            { name: 'Jump Squats', sets: 4, reps: 12, rest: '60 sec' },
            { name: 'High Knees', sets: 4, reps: '45 sec', rest: '45 sec' },
            { name: 'Push-up to Plank', sets: 3, reps: 10, rest: '60 sec' }
          ]
        },
        high: {
          focus: 'Intense HIIT & Circuit Training',
          exercises: [
            { name: 'Burpee Box Jumps', sets: 5, reps: 8, rest: '30 sec' },
            { name: 'Sprint Intervals', sets: 6, reps: '20 sec', rest: '40 sec' },
            { name: 'Battle Ropes', sets: 4, reps: '45 sec', rest: '30 sec' },
            { name: 'Medicine Ball Slams', sets: 4, reps: 15, rest: '45 sec' },
            { name: 'Kettlebell Swings', sets: 4, reps: 20, rest: '30 sec' }
          ]
        }
      },
      'muscle-gain': {
        low: {
          focus: 'Light Progressive Training',
          exercises: [
            { name: 'Dumbbell Press', sets: 3, reps: 12, rest: '90 sec' },
            { name: 'Lat Pulldowns', sets: 3, reps: 12, rest: '90 sec' },
            { name: 'Leg Press', sets: 3, reps: 15, rest: '90 sec' },
            { name: 'Seated Rows', sets: 3, reps: 12, rest: '90 sec' }
          ]
        },
        medium: {
          focus: 'Progressive Overload Training',
          exercises: [
            { name: 'Bench Press', sets: 4, reps: 8, rest: '2 min' },
            { name: 'Deadlifts', sets: 4, reps: 6, rest: '2.5 min' },
            { name: 'Overhead Press', sets: 4, reps: 8, rest: '2 min' },
            { name: 'Barbell Rows', sets: 4, reps: 8, rest: '2 min' },
            { name: 'Squats', sets: 4, reps: 8, rest: '2.5 min' }
          ]
        },
        high: {
          focus: 'Heavy Compound Lifts',
          exercises: [
            { name: 'Bench Press', sets: 5, reps: 5, rest: '3 min' },
            { name: 'Deadlifts', sets: 5, reps: 3, rest: '4 min' },
            { name: 'Overhead Press', sets: 4, reps: 6, rest: '2.5 min' },
            { name: 'Pull-ups', sets: 4, reps: 6, rest: '2 min' },
            { name: 'Front Squats', sets: 4, reps: 5, rest: '3 min' }
          ]
        }
      },
      'bodybuilding': {
        low: {
          focus: 'Isolation & Light Volume',
          exercises: [
            { name: 'Dumbbell Curls', sets: 3, reps: 12, rest: '60 sec' },
            { name: 'Tricep Extensions', sets: 3, reps: 12, rest: '60 sec' },
            { name: 'Leg Curls', sets: 3, reps: 15, rest: '60 sec' },
            { name: 'Chest Flyes', sets: 3, reps: 12, rest: '60 sec' }
          ]
        },
        medium: {
          focus: 'Volume Training & Isolation',
          exercises: [
            { name: 'Bench Press', sets: 4, reps: 10, rest: '90 sec' },
            { name: 'Incline Dumbbell Press', sets: 3, reps: 12, rest: '90 sec' },
            { name: 'Lat Pulldowns', sets: 4, reps: 10, rest: '90 sec' },
            { name: 'Seated Cable Rows', sets: 3, reps: 12, rest: '90 sec' },
            { name: 'Leg Press', sets: 4, reps: 10, rest: '90 sec' },
            { name: 'Leg Curls', sets: 3, reps: 12, rest: '90 sec' }
          ]
        },
        high: {
          focus: 'High Volume Bodybuilding',
          exercises: [
            { name: 'Bench Press', sets: 4, reps: 8, rest: '2 min' },
            { name: 'Incline Bench Press', sets: 4, reps: 10, rest: '90 sec' },
            { name: 'Cable Flyes', sets: 3, reps: 12, rest: '60 sec' },
            { name: 'Deadlifts', sets: 4, reps: 6, rest: '2.5 min' },
            { name: 'Lat Pulldowns', sets: 4, reps: 8, rest: '2 min' },
            { name: 'Face Pulls', sets: 3, reps: 15, rest: '60 sec' },
            { name: 'Squats', sets: 4, reps: 8, rest: '2.5 min' },
            { name: 'Leg Extensions', sets: 3, reps: 12, rest: '60 sec' }
          ]
        }
      }
    };

    // Adjust for equipment access
    const adjustForEquipment = (exercises, equipment) => {
      if (equipment === 'minimal') {
        return exercises.map(ex => ({
          ...ex,
          name: ex.name.replace(/Barbell|Cable|Machine/g, 'Dumbbell').replace(/Deadlifts/, 'Romanian Deadlifts')
        }));
      }
      if (equipment === 'none') {
        return exercises.map(ex => ({
          ...ex,
          name: ex.name.replace(/Barbell|Cable|Machine|Lat Pulldowns|Leg Press/g, 'Bodyweight')
        }));
      }
      return exercises;
    };

    const selectedWorkout = baseWorkouts[goal][intensity];
    const adjustedExercises = adjustForEquipment(selectedWorkout.exercises, equipment);

    // Generate weekly schedule based on frequency
    const generateWeeklySchedule = (freq) => {
      const days = [];
      const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

      if (freq <= 3) {
        // Full body workouts
        for (let i = 0; i < freq; i++) {
          days.push({
            day: dayNames[i],
            focus: 'Full Body',
            exercises: adjustedExercises.slice(0, 6)
          });
        }
      } else if (freq === 4) {
        // Push/Pull/Legs split
        days.push(
          { day: 'Monday', focus: 'Push (Chest, Shoulders, Triceps)', exercises: adjustedExercises.filter(ex => ex.name.includes('Press') || ex.name.includes('Push') || ex.name.includes('Tricep')).slice(0, 4) },
          { day: 'Tuesday', focus: 'Pull (Back, Biceps)', exercises: adjustedExercises.filter(ex => ex.name.includes('Row') || ex.name.includes('Pull') || ex.name.includes('Curl')).slice(0, 4) },
          { day: 'Thursday', focus: 'Legs', exercises: adjustedExercises.filter(ex => ex.name.includes('Squat') || ex.name.includes('Leg') || ex.name.includes('Deadlift')).slice(0, 4) },
          { day: 'Friday', focus: 'Full Body', exercises: adjustedExercises.slice(0, 5) }
        );
      } else {
        // 5-6 day split
        days.push(
          { day: 'Monday', focus: 'Chest & Triceps', exercises: adjustedExercises.filter(ex => ex.name.includes('Bench') || ex.name.includes('Chest') || ex.name.includes('Tricep')).slice(0, 5) },
          { day: 'Tuesday', focus: 'Back & Biceps', exercises: adjustedExercises.filter(ex => ex.name.includes('Row') || ex.name.includes('Pull') || ex.name.includes('Back') || ex.name.includes('Curl')).slice(0, 5) },
          { day: 'Wednesday', focus: 'Legs', exercises: adjustedExercises.filter(ex => ex.name.includes('Squat') || ex.name.includes('Leg') || ex.name.includes('Deadlift')).slice(0, 5) },
          { day: 'Thursday', focus: 'Shoulders & Abs', exercises: adjustedExercises.filter(ex => ex.name.includes('Shoulder') || ex.name.includes('Press') || ex.name.includes('Plank')).slice(0, 4) },
          { day: 'Friday', focus: 'Full Body', exercises: adjustedExercises.slice(0, 6) }
        );
        if (freq === 6) {
          days.push({ day: 'Saturday', focus: 'Active Recovery', exercises: adjustedExercises.slice(0, 3) });
        }
      }

      return days.slice(0, freq);
    };

    return {
      duration: duration,
      frequency: frequency,
      days: generateWeeklySchedule(frequency),
      restDay: frequency <= 4 ? 'Sunday' : 'None',
      notes: getWorkoutNotes(goal, intensity, equipment),
      warmUp: getWarmUpRoutine(intensity),
      coolDown: getCoolDownRoutine(intensity)
    };
  };

  // Helper functions for workout generation
  const calculateWorkoutCalories = (goal, intensity, duration) => {
    const baseCalories = {
      'fat-loss': { low: 300, medium: 500, high: 700 },
      'muscle-gain': { low: 250, medium: 400, high: 600 },
      'bodybuilding': { low: 200, medium: 350, high: 550 }
    };
    return Math.round((baseCalories[goal][intensity] * duration) / 60);
  };

  const getRecoveryTips = (goal, intensity) => {
    const tips = {
      low: ['Focus on form and consistency', 'Light stretching post-workout', 'Stay hydrated'],
      medium: ['Foam roll major muscle groups', 'Active recovery on rest days', 'Sleep 7-8 hours'],
      high: ['Prioritize recovery nutrition', 'Consider deload weeks', 'Track fatigue levels']
    };
    return tips[intensity];
  };

  const getProgressionPlan = (goal, intensity) => {
    if (intensity === 'low') return 'Increase weight by 5-10% every 2 weeks';
    if (intensity === 'medium') return 'Add 1 rep per set every week, increase weight when reaching 12 reps';
    return 'Add weight when you can complete all sets with good form';
  };

  const getWorkoutNotes = (goal, intensity, equipment) => {
    const notes = {
      'fat-loss': {
        low: 'Steady cardio with light strength for sustainable fat loss.',
        medium: 'HIIT sessions for maximum calorie burn and metabolism boost.',
        high: 'Intense training for rapid results - monitor recovery closely.'
      },
      'muscle-gain': {
        low: 'Progressive training for steady muscle development.',
        medium: 'Balanced approach with compound and isolation movements.',
        high: 'Heavy lifting for maximum muscle stimulation.'
      },
      'bodybuilding': {
        low: 'Focus on mind-muscle connection and form.',
        medium: 'Volume training for muscle hypertrophy.',
        high: 'High-intensity training for peak muscle development.'
      }
    };
    return notes[goal][intensity];
  };

  const getWarmUpRoutine = (intensity) => {
    const routines = {
      low: ['5 min light cardio', 'Dynamic stretches', 'Joint rotations'],
      medium: ['10 min moderate cardio', 'Dynamic mobility work', 'Light activation sets'],
      high: ['15 min cardio', 'Full dynamic warm-up', 'Progressive activation drills']
    };
    return routines[intensity];
  };

  const getCoolDownRoutine = (intensity) => {
    const routines = {
      low: ['Light stretching', 'Deep breathing'],
      medium: ['Static stretching', 'Foam rolling', 'Hydration'],
      high: ['Comprehensive stretching', 'Active recovery', 'Nutrition timing']
    };
    return routines[intensity];
  };

  // --- STEP 1: SEND OTP (Logic for both Sign-In and Sign-Up) ---
  const handleAuthTrigger = async () => {
    if (phoneNumber.length !== 10) return alert("10 digits required.");
    
    setOtpSending(true);
    try {
      setupRecaptcha();
      const result = await signInWithPhoneNumber(auth, `+91${phoneNumber}`, window.recaptchaVerifier);
      setConfirmationResult(result);
      setMode("otp");
    } catch (err) { 
      alert("Auth Trigger Failed,"); 
    } finally {
      setOtpSending(false);
    }
  };

  // --- STEP 2: VERIFY OTP ---
  const handleVerifyOTP = async () => {
    if (!confirmationResult || otp.length !== 6) return alert("Enter valid 6-digit OTP");
    
    setOtpLoading(true);
    try {
      const result = await confirmationResult.confirm(otp);
      const user = result.user;
      
      // Check if this is signup or signin
      if (mode === "signup-form") {
        // New user - save profile data with normalized phone
        await setDoc(doc(db, "users", user.uid), {
          ...formData,
          uid: user.uid,
          phone: normalizePhoneNumber(phoneNumber),
          createdAt: serverTimestamp()
        });
        
        // Show success notification for new profile creation
        setNotification({
          type: 'success',
          message: 'Profile successfully created! Redirecting to your dashboard...'
        });
      }
      
      // Load user data and set mode to done
      const docRef = doc(db, "users", user.uid);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        setUser(data);
        setFormData(data);
        setSelectedGoal(data.primaryGoal || 'muscle-gain');
        setDietPlan(data.dietPlan || null);
        setWorkoutPlan(data.workoutPlan || null);
        setProfilePictureUrl(data.profilePictureUrl || null);
        setMode("done");
        setLoading(false); // Set loading to false after profile is loaded
        setTimeout(() => setNotification(null), 5000);
      }
    } catch (err) {
      setNotification({
        type: 'error',
        message: 'OTP Verification Failed: ' + err.message
      });
      setTimeout(() => setNotification(null), 5000);
      setLoading(false);
    } finally {
      setOtpLoading(false);
    }
  };

  // --- MEMBERSHIP RENEWAL ---
  const handleMembershipRenewal = async (renewalPlan) => {
    if (!membershipData) {
      alert("No existing membership found. Please purchase a new membership.");
      return;
    }

    const now = new Date();

    if (membershipData.isActive && membershipData.daysLeft > 3) {
      alert(`Your membership is still active. You can renew only within 3 days of expiry. ${membershipData.daysLeft} days left.`);
      return;
    }

    setRenewalLoading(true);

    try {
      const getPlanDurationDays = (planName) => {
        if (planName.includes('1 Year')) return 365;
        if (planName.includes('6 Month')) return 180;
        if (planName.includes('3 Month')) return 90;
        return 30;
      };

      const renewalData = {
        name: user.name,
        email: user.email,
        phone: normalizePhoneNumber(user.phone),
        gender: user.gender,
        dob: membershipData.customerDob || '1990-01-01'
      };

      const planDurationDays = getPlanDurationDays(renewalPlan.name);
      const newMembershipStart = membershipData.isActive ? new Date(membershipData.expiryDate) : now;
      const newMembershipExpiry = new Date(newMembershipStart);
      newMembershipExpiry.setDate(newMembershipExpiry.getDate() + planDurationDays);

      // Create renewal payment
      const options = {
        key: "rzp_live_SWGyvwcEOL0acZ",
        amount: renewalPlan.price * 100,
        currency: "INR",
        name: "Randy Fitness Studio",
        description: `${renewalPlan.name} Membership Renewal`,
        handler: async function (response) {
          try {
            await addDoc(collection(db, "orders"), {
              to: user.email,
              message: {
                subject: `Membership Renewal: Your ${renewalPlan.name} at Randy Fitness`,
                html: `
                  <div style="font-family: sans-serif; padding: 20px; border: 1px solid #eee;">
                    <h2 style="color: #ea580c;">RANDY FITNESS STUDIO</h2>
                    <p>Hello ${user.name}, your membership has been renewed successfully.</p>
                    <hr/>
                    <p><b>Renewed Plan:</b> ${renewalPlan.name}</p>
                    <p><b>Amount Paid:</b> ₹${renewalPlan.price}</p>
                    <p><b>Transaction ID:</b> ${response.razorpay_payment_id}</p>
                    <p><b>Membership Start:</b> ${newMembershipStart.toLocaleDateString()}</p>
                    <p><b>New Expiry:</b> ${newMembershipExpiry.toLocaleDateString()}</p>
                    <hr/>
                    <p style="font-size: 10px; color: #666;">Your membership will be active from the above start date.</p>
                  </div>
                `
              },
              customerName: user.name,
              customerPhone: normalizePhoneNumber(user.phone),
              customerDob: renewalData.dob,
              customerGender: user.gender,
              paymentId: response.razorpay_payment_id,
              planDetails: renewalPlan.name,
              amountPaid: renewalPlan.price,
              isRenewal: true,
              previousMembershipId: membershipData.paymentId,
              paymentDate: now,
              membershipStartDate: newMembershipStart,
              membershipExpiryDate: newMembershipExpiry,
              createdAt: serverTimestamp()
            });

            setTimeout(() => {
              window.location.reload();
            }, 1000);

          } catch (error) {
            console.error("Renewal save error:", error);
            alert("Renewal verified but failed to save. Contact Admin.");
          }
        },
        prefill: { name: user.name, email: user.email, contact: user.phone },
        theme: { color: "#ea580c" }
      };

      const rzp = new window.Razorpay(options);
      rzp.open();

    } catch (error) {
      console.error("Renewal error:", error);
      alert("Failed to process renewal. Please try again.");
    } finally {
      setRenewalLoading(false);
    }
  };

  // --- UI SCREENS ---

  // Show preloader while loading after OTP verification or initial fetch
  if (loading) {
    return (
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
            Loading your profile...
          </p>
        </div>
      </div>
    );
  }

  // --- UI SCREENS ---

  // 1. CHOICE LANDING (Professional Entry)
  if (mode === "landing" && !loading) return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 flex items-center justify-center p-6">
      <div className="w-full max-w-lg bg-white p-10 rounded-2xl shadow-2xl border border-gray-200 text-center relative">
        {/* Back Button */}
        <button
          onClick={() => window.location.href = '/'}
          className="absolute top-6 left-6 text-gray-400 hover:text-gray-600 transition-colors"
          title="Back to Homepage"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
        </button>

        {/* Logo/Brand */}
        <div className="mb-8">
          <h1 className="text-4xl font-black text-gray-800 mb-2 uppercase tracking-tight">
            Randy <span className="text-orange-600">Fitness</span>
          </h1>
          <div className="w-16 h-1 bg-gradient-to-r from-orange-600 to-orange-700 mx-auto rounded-full"></div>
          <p className="text-gray-600 text-sm font-medium mt-4 uppercase tracking-wider">
            Premium Training Studio
          </p>
        </div>

        {/* Welcome Message */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-800 mb-3">Welcome to Randy Lab</h2>
          <p className="text-gray-600 text-sm leading-relaxed">
            Access your personalized fitness optimization dashboard
          </p>
        </div>

        {/* Action Buttons */}
        <div className="space-y-4">
          <button
            onClick={() => setMode("signup-form")}
            className="w-full bg-gradient-to-r from-orange-600 to-orange-700 hover:from-orange-700 hover:to-orange-800 text-white py-4 px-6 rounded-xl font-semibold text-lg transition-all duration-200 transform hover:scale-[1.02] shadow-lg hover:shadow-xl"
          >
            Create New Account
          </button>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-300"></div>
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="px-4 bg-white text-gray-500 font-medium uppercase tracking-wide">Existing Member</span>
            </div>
          </div>

          <button
            onClick={() => setMode("signin")}
            className="w-full bg-white border-2 border-gray-300 hover:border-orange-600 text-gray-700 hover:text-orange-600 py-4 px-6 rounded-xl font-semibold text-lg transition-all duration-200 hover:bg-orange-50"
          >
            Sign In to Dashboard
          </button>
        </div>

        {/* Footer */}
        <div className="mt-8 pt-6 border-t border-gray-200">
          <p className="text-xs text-gray-500">
            By continuing, you agree to our Terms of Service and Privacy Policy
          </p>
        </div>
      </div>
    </div>
  );

  // 2. SIGN UP FORM
  if (mode === "signup-form") return (
    <div className="min-h-screen bg-black flex items-center justify-center p-6">
      {(otpSending || otpLoading) && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-orange-600 mx-auto mb-4"></div>
            <p className="text-white font-semibold">{otpSending ? 'Sending OTP...' : 'Setting up your profile...'}</p>
            <p className="text-gray-400 text-sm mt-2">{otpSending ? 'Please wait for the OTP' : 'Please wait while we create your account'}</p>
          </div>
        </div>
      )}
      <div id="recaptcha-container"></div>
      <div className="w-full max-w-2xl bg-zinc-950 p-10 rounded-[2.5rem] border border-zinc-900">
        <h2 className="text-2xl font-black text-orange-600 uppercase mb-8">Member Enrollment</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input className="col-span-full p-4 bg-zinc-900 rounded-xl border border-zinc-800 text-white placeholder-zinc-600" placeholder="Name" onChange={(e)=>setFormData({...formData, name: e.target.value})} disabled={otpSending} />
          <input className="col-span-full p-4 bg-zinc-900 rounded-xl border border-zinc-800 text-white placeholder-zinc-600" placeholder="Email" onChange={(e)=>setFormData({...formData, email: e.target.value})} disabled={otpSending} />
          <input className="p-4 bg-zinc-900 rounded-xl border border-zinc-800 text-white placeholder-zinc-600" type="number" placeholder="Age (years)" onChange={(e)=>setFormData({...formData, age: e.target.value})} disabled={otpSending} />
          <select className="p-4 bg-zinc-900 rounded-xl border border-zinc-800 text-white" onChange={(e)=>setFormData({...formData, gender: e.target.value})} disabled={otpSending}>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </select>
          <input className="p-4 bg-zinc-900 rounded-xl border border-zinc-800 text-white placeholder-zinc-600" type="number" placeholder="Height (cm)" onChange={(e)=>setFormData({...formData, height: e.target.value})} disabled={otpSending} />
          <input className="p-4 bg-zinc-900 rounded-xl border border-zinc-800 text-white placeholder-zinc-600" type="number" placeholder="Weight (kg)" onChange={(e)=>setFormData({...formData, weight: e.target.value})} disabled={otpSending} />
          <input className="col-span-full p-4 bg-zinc-900 rounded-xl border border-zinc-800 text-white placeholder-zinc-600" placeholder="Phone Number (10 digits)" onChange={(e)=>setPhoneNumber(e.target.value)} disabled={otpSending} />
          <select className="p-4 bg-zinc-900 rounded-xl border border-zinc-800 text-white" onChange={(e)=>setFormData({...formData, diet: e.target.value})} disabled={otpSending}>
            <option value="Veg">Vegetarian</option>
            <option value="Non-Veg">Non-Vegetarian</option>
            <option value="Both">Both</option>
          </select>
          <select className="p-4 bg-zinc-900 rounded-xl border border-zinc-800 text-white" onChange={(e)=>setFormData({...formData, mealPreferences: e.target.value})} disabled={otpSending}>
            <option value="Normal">Normal Meals</option>
            <option value="Light">Light Meals</option>
            <option value="Spicy">Spicy Meals</option>
            <option value="Bland">Bland Meals</option>
          </select>
          <button onClick={handleAuthTrigger} disabled={otpSending} className={`col-span-full py-5 rounded-2xl font-black uppercase mt-4 transition ${otpSending ? 'bg-orange-800 cursor-not-allowed' : 'bg-orange-600 hover:bg-orange-700'}`}>Send OTP</button>
          <button onClick={() => setMode("landing")} disabled={otpSending} className="col-span-full text-[10px] uppercase font-black text-zinc-600 mt-2 hover:text-zinc-400 disabled:opacity-50">Back</button>
        </div>
      </div>
    </div>
  );

  // 3. SIGN IN (Phone Only)
  if (mode === "signin") return (
    <div className="min-h-screen bg-black flex items-center justify-center p-6">
      {(otpSending || otpLoading) && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-orange-600 mx-auto mb-4"></div>
            <p className="text-white font-semibold">{otpSending ? 'Sending OTP...' : 'Verifying your account...'}</p>
            <p className="text-gray-400 text-sm mt-2">{otpSending ? 'Please wait for the OTP' : 'Please wait, we are signing you in...'}</p>
          </div>
        </div>
      )}
      <div id="recaptcha-container"></div>
      <div className="w-full max-w-md bg-zinc-950 p-10 rounded-[2.5rem] border border-zinc-900">
        <h2 className="text-2xl font-black text-white uppercase mb-8 italic text-center">Welcome <span className="text-orange-600">Back</span></h2>
        <input className="w-full p-5 bg-zinc-900 rounded-2xl text-white text-center border border-zinc-800 mb-6" placeholder="Registered Phone Number" onChange={(e)=>setPhoneNumber(e.target.value)} disabled={otpSending} />
        <button onClick={handleAuthTrigger} disabled={otpSending} className={`w-full py-5 rounded-2xl font-black uppercase text-white ${otpSending ? 'bg-orange-800 cursor-not-allowed' : 'bg-orange-600 hover:bg-orange-700 transition'}`}>Sign In</button>
        <button onClick={() => setMode("landing")} disabled={otpSending} className="w-full text-[10px] uppercase font-black text-zinc-600 mt-6 hover:text-zinc-400 disabled:opacity-50">New User? Signup</button>
      </div>
    </div>
  );

  // 4. OTP VERIFICATION
  if (mode === "otp") return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      {otpLoading && (
        <div className="fixed inset-0 z-50 bg-white/90 backdrop-blur-sm flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-800 font-semibold">Verifying your code...</p>
            <p className="text-gray-600 text-sm mt-2">Please wait</p>
          </div>
        </div>
      )}
      <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-lg border border-gray-200 text-center">
        <h2 className="text-gray-800 text-xl font-semibold mb-2">Verify Your Phone</h2>
        <p className="text-gray-600 text-sm mb-6">Enter the 6-digit code sent to your phone</p>
        <div className="relative mb-6">
          <input 
            className="w-full p-4 bg-gray-100 border border-gray-300 rounded-lg text-gray-800 text-center text-2xl font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent" 
            maxLength="6" 
            placeholder="000000" 
            value={otp}
            onChange={(e)=>setOtp(e.target.value)} 
            disabled={otpLoading}
          />
          {!otpLoading && (
            <button
              onClick={async () => {
                try {
                  const text = await navigator.clipboard.readText();
                  const otpMatch = text.match(/\b\d{6}\b/);
                  if (otpMatch) {
                    setOtp(otpMatch[0]);
                  }
                } catch (err) {
                  alert('Unable to paste from clipboard');
                }
              }}
              className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700 text-sm"
              title="Paste OTP from clipboard"
            >
              📋
            </button>
          )}
        </div>
        {!otpLoading && (
          <p className="text-xs text-gray-500 mb-4">Tip: You can paste the OTP code from your SMS</p>
        )}
        <button 
          onClick={handleVerifyOTP} 
          disabled={otpLoading}
          className={`w-full py-3 rounded-lg font-semibold text-white transition-colors flex items-center justify-center gap-2 ${
            otpLoading 
              ? 'bg-blue-400 cursor-not-allowed' 
              : 'bg-blue-600 hover:bg-blue-700'
          }`}
        >
          {otpLoading ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              Verifying...
            </>
          ) : (
            'Verify Code'
          )}
        </button>
      </div>
    </div>
  );

  // 5. PROFESSIONAL DASHBOARD WITH AI GENERATORS
  if (mode === "done" && user) return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 text-gray-900">
      {/* Header Navigation */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div>
              <h1 className="text-3xl font-black text-orange-600">Randy<span className="text-gray-800 text-xl"> Fitness</span></h1>
              <p className="text-gray-600 text-xs font-semibold uppercase tracking-wider">Member Dashboard</p>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="text-right">
              <p className="text-gray-500 text-sm">Welcome back</p>
              <p className="text-gray-800 font-semibold">{user.name}</p>
            </div>
            <button
              onClick={() => {signOut(auth); window.location.reload();}}
              className="bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded-xl font-semibold text-sm transition-colors shadow-sm"
            >
              Logout
            </button>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <nav className="flex gap-2 overflow-x-auto">
            {[
              { id: 'overview', label: 'Overview' },
              { id: 'biodata', label: 'Bio Data' },
              { id: 'goals', label: 'Goals' },
              { id: 'diet', label: 'Diet Plan' },
              { id: 'workout', label: 'Workout' },
              { id: 'membership', label: 'Membership' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setDashboardView(tab.id)}
                className={`px-6 py-3 rounded-xl font-semibold text-sm whitespace-nowrap transition-all duration-200 ${
                  dashboardView === tab.id
                    ? 'bg-orange-600 text-white shadow-lg'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200 hover:text-gray-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Preloader for loading notification */}
      {notification?.type === 'loading' && (
        <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-orange-600 mx-auto mb-4"></div>
            <p className="text-white font-semibold">{notification.message}</p>
          </div>
        </div>
      )}

      {/* Regular notification */}
      {notification && notification.type !== 'loading' && (
        <div className="fixed top-20 right-6 z-50 animate-in slide-in-from-right duration-300">
          <div className={`px-6 py-4 rounded-2xl font-semibold text-sm shadow-2xl ${
            notification.type === 'success'
              ? 'bg-green-600 text-white border border-green-500'
              : notification.type === 'error'
              ? 'bg-red-600 text-white border border-red-500'
              : 'bg-blue-600 text-white border border-blue-500'
          }`}>
            {notification.message}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-6 py-10">

        {/* OVERVIEW TAB */}
        {dashboardView === 'overview' && (
          <div className="space-y-8">
            {/* Welcome Section */}
            <div className="bg-white border border-gray-200 rounded-2xl p-8 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-3xl font-bold text-gray-800 mb-2">Welcome back, <span className="text-orange-600">{user.name}</span></h2>
                  <p className="text-gray-600">Here's your fitness overview</p>
                </div>
                <div className="text-right">
                  <p className="text-gray-500 text-sm">Member since</p>
                  <p className="text-gray-800 font-semibold">
                    {membershipData && membershipData.isActive
                      ? (user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'Today')
                      : 'Not an active member'
                    }
                  </p>
                </div>
              </div>
            </div>

            {/* Profile Picture Section */}
            <div className="bg-white border border-gray-200 rounded-2xl p-8 shadow-sm">
              <h3 className="text-2xl font-bold text-orange-600 mb-6">Profile Picture</h3>
              <div className="flex items-center gap-6">
                <div className="relative">
                  <div className="w-24 h-24 rounded-full border-4 border-orange-600 overflow-hidden bg-gray-100">
                    {profilePictureUrl ? (
                      <img
                        src={profilePictureUrl}
                        alt="Profile"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-2xl text-gray-400">
                        <svg className="w-12 h-12" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
                        </svg>
                      </div>
                    )}
                  </div>
                  {uploadingPicture && (
                    <div className="absolute inset-0 bg-white/80 rounded-full flex items-center justify-center">
                      <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-orange-600"></div>
                    </div>
                  )}
                </div>
                <div className="flex-1">
                  <p className="text-gray-600 text-sm mb-3">
                    Upload a profile picture to personalize your dashboard experience
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleProfilePictureUpload}
                    className="hidden"
                    disabled={uploadingPicture}
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className={`px-6 py-3 rounded-xl font-semibold text-sm transition-all ${
                      uploadingPicture
                        ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                        : 'bg-orange-600 hover:bg-orange-700 text-white shadow-sm hover:shadow-md'
                    }`}
                    disabled={uploadingPicture}
                  >
                    {uploadingPicture ? 'UPLOADING...' : '📷 Change Photo'}
                  </button>
                  <p className="text-gray-500 text-xs mt-2">
                    Max file size: 5MB. Supported formats: JPG, PNG, GIF
                  </p>
                </div>
              </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
                <p className="text-gray-500 text-xs font-semibold uppercase mb-2">Name</p>
                <p className="text-2xl font-bold text-orange-600">{user.name || 'N/A'}</p>
              </div>
              <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
                <p className="text-gray-500 text-xs font-semibold uppercase mb-2">Current Goal</p>
                <p className="text-2xl font-bold text-blue-600 capitalize">{selectedGoal.replace('-', ' ')}</p>
              </div>
              <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
                <p className="text-gray-500 text-xs font-semibold uppercase mb-2">Weight</p>
                <p className="text-2xl font-bold text-green-600">{user.weight} kg</p>
              </div>
              <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
                <p className="text-gray-500 text-xs font-semibold uppercase mb-2">Membership</p>
                {membershipData ? (
                  <div>
                    <p className={`text-lg font-bold ${membershipData.isActive ? 'text-green-600' : 'text-red-600'}`}>
                      {membershipData.isActive ? 'ACTIVE' : 'EXPIRED'}
                    </p>
                    <p className="text-gray-500 text-xs">{membershipData.daysLeft} days left</p>
                  </div>
                ) : (
                  <p className="text-lg font-bold text-gray-500">No Membership</p>
                )}
              </div>
            </div>

            {/* Two Column Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-white border border-gray-200 rounded-2xl p-8 shadow-sm">
                <h3 className="text-2xl font-bold text-orange-600 mb-6">Quick Status</h3>
                <div className="space-y-4">
                  <div className="flex justify-between items-center py-3 border-b border-gray-200">
                    <span className="text-gray-600">Age</span>
                    <span className="font-semibold text-gray-800">{user.age} years</span>
                  </div>
                  <div className="flex justify-between items-center py-3 border-b border-gray-200">
                    <span className="text-gray-600">Height</span>
                    <span className="font-semibold text-gray-800">{user.height} cm</span>
                  </div>
                  <div className="flex justify-between items-center py-3 border-b border-gray-200">
                    <span className="text-gray-600">Gender</span>
                    <span className="font-semibold text-gray-800">{user.gender || 'Male'}</span>
                  </div>
                  <div className="flex justify-between items-center py-3">
                    <span className="text-gray-600">Member Since</span>
                    <span className="font-semibold text-gray-800 text-sm">
                      {membershipData && membershipData.isActive
                        ? (user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'Today')
                        : 'Not an active member'
                      }
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-gray-200 rounded-2xl p-8 shadow-sm">
                <h3 className="text-2xl font-bold text-orange-600 mb-6">Your Journey</h3>
                <div className="space-y-4">
                  <div className="text-center py-6 bg-gray-50 rounded-xl">
                    <p className="text-gray-500 text-xs mb-2">Primary Goal</p>
                    <p className="text-2xl font-bold text-orange-600 uppercase">{selectedGoal.replace('-', ' ')}</p>
                  </div>
                  <p className="text-gray-600 text-sm leading-relaxed">
                    {selectedGoal === 'fat-loss' && 'Focus on caloric deficit with high-intensity cardio and strength training.'}
                    {selectedGoal === 'muscle-gain' && 'Build lean muscle with progressive overload and high protein intake.'}
                    {selectedGoal === 'bodybuilding' && 'Optimize for competition with strict nutrition and structured training.'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* BIO DATA TAB */}
        {dashboardView === 'biodata' && (
          <div className="space-y-6">
            <div className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800 rounded-3xl p-10">
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-3xl font-black text-orange-600">Bio Data</h2>
                <button 
                  onClick={() => {
                    if (editMode) {
                      setEditMode(false);
                      setEditFormData({});
                      setEditMessage('');
                    } else {
                      setEditMode(true);
                      setEditFormData(formData);
                    }
                  }}
                  className={`px-6 py-2 rounded-xl font-bold text-sm transition ${
                    editMode 
                      ? 'bg-red-600 hover:bg-red-700 text-white' 
                      : 'bg-orange-600 hover:bg-orange-700 text-white'
                  }`}
                >
                  {editMode ? 'Cancel' : 'Edit Profile'}
                </button>
              </div>

              {/* Edit Message */}
              {editMessage && (
                <div className={`mb-6 p-4 rounded-xl font-bold text-sm ${
                  editMessage.includes('✅') 
                    ? 'bg-green-900 text-green-200 border border-green-700' 
                    : 'bg-red-900 text-red-200 border border-red-700'
                }`}>
                  {editMessage}
                </div>
              )}

              {/* VIEW MODE */}
              {!editMode ? (
                <div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-zinc-800 rounded-2xl p-6">
                      <p className="text-zinc-500 text-xs font-bold uppercase mb-3">Full Name</p>
                      <p className="text-2xl font-black text-white">{formData.name}</p>
                    </div>
                    <div className="bg-zinc-800 rounded-2xl p-6">
                      <p className="text-zinc-500 text-xs font-bold uppercase mb-3">Email</p>
                      <p className="text-lg font-black text-blue-400 break-all">{formData.email}</p>
                    </div>
                    <div className="bg-zinc-800 rounded-2xl p-6">
                      <p className="text-zinc-500 text-xs font-bold uppercase mb-3">Phone</p>
                      <p className="text-2xl font-black text-white">+91 {formData.phone}</p>
                    </div>
                    <div className="bg-zinc-800 rounded-2xl p-6">
                      <p className="text-zinc-500 text-xs font-bold uppercase mb-3">Age</p>
                      <p className="text-2xl font-black text-green-400">{formData.age} years</p>
                    </div>
                    <div className="bg-zinc-800 rounded-2xl p-6">
                      <p className="text-zinc-500 text-xs font-bold uppercase mb-3">Gender</p>
                      <p className="text-2xl font-black text-purple-400">{formData.gender || 'Male'}</p>
                    </div>
                    <div className="bg-zinc-800 rounded-2xl p-6">
                      <p className="text-zinc-500 text-xs font-bold uppercase mb-3">Height</p>
                      <p className="text-2xl font-black text-cyan-400">{formData.height} cm</p>
                    </div>
                    <div className="bg-zinc-800 rounded-2xl p-6">
                      <p className="text-zinc-500 text-xs font-bold uppercase mb-3">Weight</p>
                      <p className="text-2xl font-black text-yellow-400">{formData.weight} kg</p>
                    </div>
                    <div className="bg-zinc-800 rounded-2xl p-6">
                      <p className="text-zinc-500 text-xs font-bold uppercase mb-3">Diet Type</p>
                      <p className="text-2xl font-black text-red-400">{formData.diet}</p>
                    </div>
                  </div>

                  <div className="mt-8 pt-8 border-t border-zinc-700">
                    <p className="text-zinc-500 text-xs font-bold uppercase mb-4">Preferences</p>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-zinc-800 rounded-xl p-4">
                        <p className="text-zinc-600 text-xs mb-2">Meal Preferences</p>
                        <p className="font-black text-white">{formData.mealPreferences || 'Normal'}</p>
                      </div>
                      <div className="bg-zinc-800 rounded-xl p-4">
                        <p className="text-zinc-600 text-xs mb-2">Member Status</p>
                        <p className="font-black text-green-400">✓ Active</p>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* EDIT MODE */
                <div className="space-y-6">
                  <div className="bg-zinc-800 rounded-2xl p-6 border border-orange-600">
                    <p className="text-zinc-400 text-xs font-bold uppercase mb-3">ℹ️ Note</p>
                    <p className="text-zinc-300 text-sm">Update your information below. The AI diet and workout generators will adapt to your updated bio data.</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="text-zinc-400 text-xs font-bold uppercase mb-2 block">Full Name</label>
                      <input 
                        type="text"
                        value={editFormData.name || ''}
                        onChange={(e) => setEditFormData({...editFormData, name: e.target.value})}
                        className="w-full p-4 bg-zinc-900 rounded-xl border border-zinc-700 text-white placeholder-zinc-600 focus:border-orange-600 focus:outline-none transition"
                        placeholder="Your name"
                      />
                    </div>

                    <div>
                      <label className="text-zinc-400 text-xs font-bold uppercase mb-2 block">Email</label>
                      <input 
                        type="email"
                        value={editFormData.email || ''}
                        onChange={(e) => setEditFormData({...editFormData, email: e.target.value})}
                        className="w-full p-4 bg-zinc-900 rounded-xl border border-zinc-700 text-white placeholder-zinc-600 focus:border-orange-600 focus:outline-none transition"
                        placeholder="your@email.com"
                      />
                    </div>

                    <div>
                      <label className="text-zinc-400 text-xs font-bold uppercase mb-2 block">Age (years)</label>
                      <input 
                        type="number"
                        value={editFormData.age || ''}
                        onChange={(e) => setEditFormData({...editFormData, age: e.target.value})}
                        className="w-full p-4 bg-zinc-900 rounded-xl border border-zinc-700 text-white placeholder-zinc-600 focus:border-orange-600 focus:outline-none transition"
                        placeholder="25"
                      />
                    </div>

                    <div>
                      <label className="text-zinc-400 text-xs font-bold uppercase mb-2 block">Gender</label>
                      <select 
                        value={editFormData.gender || 'Male'}
                        onChange={(e) => setEditFormData({...editFormData, gender: e.target.value})}
                        className="w-full p-4 bg-zinc-900 rounded-xl border border-zinc-700 text-white focus:border-orange-600 focus:outline-none transition"
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-zinc-400 text-xs font-bold uppercase mb-2 block">Height (cm)</label>
                      <input 
                        type="number"
                        value={editFormData.height || ''}
                        onChange={(e) => setEditFormData({...editFormData, height: e.target.value})}
                        className="w-full p-4 bg-zinc-900 rounded-xl border border-zinc-700 text-white placeholder-zinc-600 focus:border-orange-600 focus:outline-none transition"
                        placeholder="175"
                      />
                    </div>

                    <div>
                      <label className="text-zinc-400 text-xs font-bold uppercase mb-2 block">Weight (kg)</label>
                      <input 
                        type="number"
                        value={editFormData.weight || ''}
                        onChange={(e) => setEditFormData({...editFormData, weight: e.target.value})}
                        className="w-full p-4 bg-zinc-900 rounded-xl border border-zinc-700 text-white placeholder-zinc-600 focus:border-orange-600 focus:outline-none transition"
                        placeholder="75"
                      />
                    </div>

                    <div>
                      <label className="text-zinc-400 text-xs font-bold uppercase mb-2 block">Diet Type</label>
                      <select 
                        value={editFormData.diet || 'Veg'}
                        onChange={(e) => setEditFormData({...editFormData, diet: e.target.value})}
                        className="w-full p-4 bg-zinc-900 rounded-xl border border-zinc-700 text-white focus:border-orange-600 focus:outline-none transition"
                      >
                        <option value="Veg">Vegetarian</option>
                        <option value="Non-Veg">Non-Vegetarian</option>
                        <option value="Both">Both</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-zinc-400 text-xs font-bold uppercase mb-2 block">Meal Preferences</label>
                      <select 
                        value={editFormData.mealPreferences || 'Normal'}
                        onChange={(e) => setEditFormData({...editFormData, mealPreferences: e.target.value})}
                        className="w-full p-4 bg-zinc-900 rounded-xl border border-zinc-700 text-white focus:border-orange-600 focus:outline-none transition"
                      >
                        <option value="Normal">Normal Meals</option>
                        <option value="Light">Light Meals</option>
                        <option value="Spicy">Spicy Meals</option>
                        <option value="Bland">Bland Meals</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex gap-4 mt-8">
                    <button 
                      onClick={saveProfileChanges}
                      className="flex-1 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 py-4 rounded-2xl font-black uppercase transition"
                    >
                      ✅ Save Changes
                    </button>
                    <button 
                      onClick={() => {
                        setEditMode(false);
                        setEditFormData({});
                        setEditMessage('');
                      }}
                      className="flex-1 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 py-4 rounded-2xl font-black uppercase transition"
                    >
                      ❌ Discard
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* GOALS TAB */}
        {dashboardView === 'goals' && (
          <div className="space-y-6">
            <div className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800 rounded-3xl p-10">
              <h2 className="text-3xl font-black text-orange-600 mb-8">🎯 Select Your Primary Goal</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
                {[
                  {
                    id: 'fat-loss',
                    title: '🔥 Fat Loss',
                    desc: 'Burn fat & get shredded',
                    color: 'border-red-600 bg-red-950',
                    accentColor: 'text-red-400',
                    details: ['Caloric Deficit', 'High Cardio', 'Maintain Muscle', '3-4L Water Daily']
                  },
                  {
                    id: 'muscle-gain',
                    title: '💪 Muscle Gain',
                    desc: 'Build lean muscle mass',
                    color: 'border-blue-600 bg-blue-950',
                    accentColor: 'text-blue-400',
                    details: ['Caloric Surplus', 'Progressive Overload', 'High Protein', 'Sleep 8hrs']
                  },
                  {
                    id: 'bodybuilding',
                    title: '🏆 Bodybuilding',
                    desc: 'Competitive physique',
                    color: 'border-purple-600 bg-purple-950',
                    accentColor: 'text-purple-400',
                    details: ['Strict Macro Tracking', 'Advanced Periodization', 'Peak Condition', 'Competition Ready']
                  }
                ].map(goal => (
                  <div
                    key={goal.id}
                    onClick={() => setSelectedGoal(goal.id)}
                    className={`cursor-pointer border-3 rounded-2xl p-8 transition transform hover:scale-105 ${
                      selectedGoal === goal.id 
                        ? `${goal.color} border-opacity-100` 
                        : 'border-zinc-700 border-opacity-30 hover:border-opacity-60'
                    }`}
                  >
                    <h3 className={`text-2xl font-black mb-2 ${goal.accentColor}`}>{goal.title}</h3>
                    <p className="text-zinc-400 text-sm mb-4">{goal.desc}</p>
                    <ul className="space-y-2">
                      {goal.details.map((detail, idx) => (
                        <li key={idx} className="text-zinc-500 text-xs flex items-center gap-2">
                          <span className="w-2 h-2 bg-orange-600 rounded-full"></span>
                          {detail}
                        </li>
                      ))}
                    </ul>
                    {selectedGoal === goal.id && (
                      <div className="mt-6 p-3 bg-orange-600 rounded-lg text-center">
                        <p className="font-black text-white text-sm">✓ Selected</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="bg-zinc-800 rounded-2xl p-6 mb-6">
                <p className="text-zinc-400 text-sm mb-4">
                  <span className="font-black text-orange-400">Selected Goal:</span> {selectedGoal.replace('-', ' ').toUpperCase()}
                </p>
                <p className="text-zinc-500 text-xs leading-relaxed">
                  Your AI-powered diet and workout plans will be automatically generated based on your selected goal, bio data, and preferences.
                </p>
              </div>

              {/* Workout Preferences Section */}
              <div className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800 rounded-3xl p-8 mb-8">
                <h3 className="text-2xl font-black text-blue-600 mb-6">⚙️ Workout Preferences</h3>
                <p className="text-zinc-400 text-sm mb-6">Customize your workout plan by setting your preferences below. These will be used to generate the perfect training program for you.</p>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  {/* Workout Intensity */}
                  <div className="bg-zinc-800 rounded-2xl p-6">
                    <label className="text-zinc-400 text-xs font-bold uppercase mb-3 block">Intensity Level</label>
                    <select 
                      value={workoutIntensity}
                      onChange={(e) => setWorkoutIntensity(e.target.value)}
                      className="w-full p-3 bg-zinc-900 rounded-xl border border-zinc-700 text-white focus:border-blue-600 focus:outline-none transition"
                    >
                      <option value="low">Low - Beginner Friendly</option>
                      <option value="medium">Medium - Moderate Challenge</option>
                      <option value="high">High - Advanced Training</option>
                    </select>
                    <p className="text-zinc-600 text-xs mt-2">
                      {workoutIntensity === 'low' && 'Gentle workouts, focus on form'}
                      {workoutIntensity === 'medium' && 'Balanced intensity, progressive overload'}
                      {workoutIntensity === 'high' && 'Maximum effort, heavy lifting'}
                    </p>
                  </div>

                  {/* Workout Duration */}
                  <div className="bg-zinc-800 rounded-2xl p-6">
                    <label className="text-zinc-400 text-xs font-bold uppercase mb-3 block">Session Duration (min)</label>
                    <select 
                      value={workoutDuration}
                      onChange={(e) => setWorkoutDuration(e.target.value)}
                      className="w-full p-3 bg-zinc-900 rounded-xl border border-zinc-700 text-white focus:border-blue-600 focus:outline-none transition"
                    >
                      <option value="30">30 minutes - Quick sessions</option>
                      <option value="45">45 minutes - Moderate time</option>
                      <option value="60">60 minutes - Standard workout</option>
                      <option value="90">90 minutes - Extended training</option>
                    </select>
                    <p className="text-zinc-600 text-xs mt-2">
                      {workoutDuration === '30' && 'Perfect for busy schedules'}
                      {workoutDuration === '45' && 'Good balance of time & results'}
                      {workoutDuration === '60' && 'Most effective duration'}
                      {workoutDuration === '90' && 'For serious training sessions'}
                    </p>
                  </div>

                  {/* Workout Frequency */}
                  <div className="bg-zinc-800 rounded-2xl p-6">
                    <label className="text-zinc-400 text-xs font-bold uppercase mb-3 block">Sessions Per Week</label>
                    <select 
                      value={workoutFrequency}
                      onChange={(e) => setWorkoutFrequency(e.target.value)}
                      className="w-full p-3 bg-zinc-900 rounded-xl border border-zinc-700 text-white focus:border-blue-600 focus:outline-none transition"
                    >
                      <option value="3">3 days - Beginner level</option>
                      <option value="4">4 days - Intermediate</option>
                      <option value="5">5 days - Advanced</option>
                      <option value="6">6 days - Elite training</option>
                    </select>
                    <p className="text-zinc-600 text-xs mt-2">
                      {workoutFrequency === '3' && '3 workout days, 4 rest days'}
                      {workoutFrequency === '4' && '4 workout days, 3 rest days'}
                      {workoutFrequency === '5' && '5 workout days, 2 rest days'}
                      {workoutFrequency === '6' && '6 workout days, 1 rest day'}
                    </p>
                  </div>

                  {/* Equipment Access */}
                  <div className="bg-zinc-800 rounded-2xl p-6">
                    <label className="text-zinc-400 text-xs font-bold uppercase mb-3 block">Equipment Access</label>
                    <select 
                      value={equipmentAccess}
                      onChange={(e) => setEquipmentAccess(e.target.value)}
                      className="w-full p-3 bg-zinc-900 rounded-xl border border-zinc-700 text-white focus:border-blue-600 focus:outline-none transition"
                    >
                      <option value="full">Full Gym - All equipment available</option>
                      <option value="minimal">Home Gym - Basic equipment</option>
                      <option value="none">Bodyweight Only - No equipment</option>
                    </select>
                    <p className="text-zinc-600 text-xs mt-2">
                      {equipmentAccess === 'full' && 'Access to all gym equipment'}
                      {equipmentAccess === 'minimal' && 'Dumbbells, resistance bands'}
                      {equipmentAccess === 'none' && 'Bodyweight exercises only'}
                    </p>
                  </div>
                </div>

                {/* Current Preferences Summary */}
                <div className="mt-6 p-4 bg-blue-900/20 border border-blue-700 rounded-xl">
                  <p className="text-blue-200 text-sm font-bold mb-2">📋 Your Current Workout Preferences:</p>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                    <div>
                      <span className="text-zinc-400">Intensity:</span>
                      <span className="text-blue-400 font-black ml-1">{workoutIntensity.toUpperCase()}</span>
                    </div>
                    <div>
                      <span className="text-zinc-400">Duration:</span>
                      <span className="text-blue-400 font-black ml-1">{workoutDuration} min</span>
                    </div>
                    <div>
                      <span className="text-zinc-400">Frequency:</span>
                      <span className="text-blue-400 font-black ml-1">{workoutFrequency}x/week</span>
                    </div>
                    <div>
                      <span className="text-zinc-400">Equipment:</span>
                      <span className="text-blue-400 font-black ml-1">{equipmentAccess.toUpperCase()}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex gap-4">
                <button 
                  onClick={generateDietPlan}
                  className="flex-1 bg-gradient-to-r from-orange-600 to-orange-700 hover:from-orange-700 hover:to-orange-800 py-4 rounded-2xl font-black uppercase transition"
                >
                  🍽️ Generate AI Diet Plan
                </button>
                <button 
                  onClick={generateWorkoutPlan}
                  className="flex-1 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 py-4 rounded-2xl font-black uppercase transition"
                >
                  💪 Generate AI Workout Plan
                </button>
              </div>
            </div>
          </div>
        )}

        {/* DIET PLAN TAB */}
        {dashboardView === 'diet' && (
          <div className="space-y-6">
            {!dietPlan ? (
              <div className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800 rounded-3xl p-10 text-center">
                <p className="text-4xl mb-4">🍽️</p>
                <h2 className="text-2xl font-black text-zinc-400 mb-4">No Diet Plan Generated Yet</h2>
                <p className="text-zinc-500 mb-6">Select a goal and generate your personalized AI diet plan</p>
                <button 
                  onClick={() => {setDashboardView('goals'); generateDietPlan();}}
                  className="bg-orange-600 hover:bg-orange-700 px-8 py-3 rounded-xl font-black uppercase transition"
                >
                  Generate Diet Plan
                </button>
              </div>
            ) : (
              <div className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800 rounded-3xl p-10">
                <div className="flex items-center justify-between mb-8">
                  <h2 className="text-3xl font-black text-orange-600">🍽️ AI Diet Plan</h2>
                  <span className="text-xs text-zinc-500">Goal: <span className="font-black text-orange-400">{dietPlan.goal.replace('-', ' ').toUpperCase()}</span></span>
                </div>

                {/* Update Notification */}
                <div className="mb-6 p-4 bg-blue-900 border border-blue-700 rounded-xl">
                  <p className="text-blue-200 text-sm font-bold">💡 Tip: Update your diet plan to reflect any changes you made to your bio data (height, weight, age, diet type). Click "Regenerate Plan" button below.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                  <div className="bg-zinc-800 rounded-2xl p-6 border-l-4 border-red-600">
                    <p className="text-zinc-500 text-xs font-bold mb-2">DAILY CALORIES</p>
                    <p className="text-3xl font-black text-red-400">{dietPlan.calories}</p>
                    <p className="text-zinc-600 text-xs mt-2">kcal/day</p>
                  </div>
                  <div className="bg-zinc-800 rounded-2xl p-6 border-l-4 border-blue-600">
                    <p className="text-zinc-500 text-xs font-bold mb-2">PROTEIN</p>
                    <p className="text-3xl font-black text-blue-400">{dietPlan.protein}</p>
                    <p className="text-zinc-600 text-xs mt-2">grams/day</p>
                  </div>
                  <div className="bg-zinc-800 rounded-2xl p-6 border-l-4 border-green-600">
                    <p className="text-zinc-500 text-xs font-bold mb-2">FAT</p>
                    <p className="text-3xl font-black text-green-400">{dietPlan.fat}</p>
                    <p className="text-zinc-600 text-xs mt-2">grams/day</p>
                  </div>
                  <div className="bg-zinc-800 rounded-2xl p-6 border-l-4 border-yellow-600">
                    <p className="text-zinc-500 text-xs font-bold mb-2">CARBS</p>
                    <p className="text-3xl font-black text-yellow-400">{dietPlan.carbs}</p>
                    <p className="text-zinc-600 text-xs mt-2">grams/day</p>
                  </div>
                </div>

                <div className="mb-8">
                  <h3 className="text-xl font-black text-orange-600 mb-4">📋 Daily Meals</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-zinc-800 rounded-2xl p-6">
                      <p className="text-orange-400 font-black text-sm mb-2">🌅 BREAKFAST</p>
                      <p className="text-white font-bold">{dietPlan.meals.breakfast}</p>
                    </div>
                    <div className="bg-zinc-800 rounded-2xl p-6">
                      <p className="text-blue-400 font-black text-sm mb-2">🍱 LUNCH</p>
                      <p className="text-white font-bold">{dietPlan.meals.lunch}</p>
                    </div>
                    <div className="bg-zinc-800 rounded-2xl p-6">
                      <p className="text-purple-400 font-black text-sm mb-2">🍴 SNACK</p>
                      <p className="text-white font-bold">{dietPlan.meals.snack}</p>
                    </div>
                    <div className="bg-zinc-800 rounded-2xl p-6">
                      <p className="text-red-400 font-black text-sm mb-2">🍖 DINNER</p>
                      <p className="text-white font-bold">{dietPlan.meals.dinner}</p>
                    </div>
                  </div>
                </div>

                <div className="bg-zinc-800 rounded-2xl p-6">
                  <h3 className="text-lg font-black text-green-400 mb-4">💡 Nutrition Tips</h3>
                  <ul className="space-y-3">
                    {dietPlan.tips.map((tip, idx) => (
                      <li key={idx} className="flex items-start gap-3">
                        <span className="text-orange-600 font-black mt-1">✓</span>
                        <span className="text-zinc-300">{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button 
                  onClick={generateDietPlan}
                  className="w-full mt-8 bg-orange-600 hover:bg-orange-700 py-3 rounded-xl font-black uppercase transition"
                >
                  🔄 Regenerate Plan
                </button>
              </div>
            )}
          </div>
        )}

        {/* WORKOUT PLAN TAB */}
        {dashboardView === 'workout' && (
          <div className="space-y-6">
            {!workoutPlan ? (
              <div className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800 rounded-3xl p-10 text-center">
                <p className="text-4xl mb-4">💪</p>
                <h2 className="text-2xl font-black text-zinc-400 mb-4">No Workout Plan Generated Yet</h2>
                <p className="text-zinc-500 mb-6">Select a goal and generate your personalized AI workout plan</p>
                <button 
                  onClick={() => {setDashboardView('goals'); generateWorkoutPlan();}}
                  className="bg-blue-600 hover:bg-blue-700 px-8 py-3 rounded-xl font-black uppercase transition"
                >
                  Generate Workout Plan
                </button>
              </div>
            ) : (
              <div className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800 rounded-3xl p-10">
                <div className="flex items-center justify-between mb-8">
                  <h2 className="text-3xl font-black text-blue-600">💪 AI Workout Plan</h2>
                  <span className="text-xs text-zinc-500">Goal: <span className="font-black text-blue-400">{workoutPlan.goal.replace('-', ' ').toUpperCase()}</span></span>
                </div>

                {/* Update Notification */}
                <div className="mb-6 p-4 bg-purple-900 border border-purple-700 rounded-xl">
                  <p className="text-purple-200 text-sm font-bold">💡 Tip: If you updated your age, weight, or fitness goal, regenerate your workout plan to see adjustments. Click "Regenerate Plan" button below.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                  <div className="bg-zinc-800 rounded-2xl p-6 border-l-4 border-blue-600">
                    <p className="text-zinc-500 text-xs font-bold mb-2">SESSIONS/WEEK</p>
                    <p className="text-3xl font-black text-blue-400">{workoutPlan.frequency}</p>
                  </div>
                  <div className="bg-zinc-800 rounded-2xl p-6 border-l-4 border-pink-600">
                    <p className="text-zinc-500 text-xs font-bold mb-2">DURATION/SESSION</p>
                    <p className="text-3xl font-black text-pink-400">{workoutPlan.duration}</p>
                    <p className="text-zinc-600 text-xs mt-2">minutes</p>
                  </div>
                  <div className="bg-zinc-800 rounded-2xl p-6 border-l-4 border-green-600">
                    <p className="text-zinc-500 text-xs font-bold mb-2">ESTIMATED CALORIES</p>
                    <p className="text-3xl font-black text-green-400">{workoutPlan.estimatedCaloriesBurn}</p>
                    <p className="text-zinc-600 text-xs mt-2">per session</p>
                  </div>
                </div>

                {/* Workout Preferences Summary */}
                <div className="bg-zinc-800 rounded-2xl p-6 mb-8">
                  <h3 className="text-lg font-black text-purple-400 mb-4">⚙️ Your Workout Settings</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div className="bg-zinc-900 rounded-xl p-3">
                      <p className="text-zinc-500 text-xs mb-1">Intensity</p>
                      <p className="text-purple-400 font-black">{workoutPlan.intensity?.toUpperCase()}</p>
                    </div>
                    <div className="bg-zinc-900 rounded-xl p-3">
                      <p className="text-zinc-500 text-xs mb-1">Duration</p>
                      <p className="text-purple-400 font-black">{workoutPlan.duration} min</p>
                    </div>
                    <div className="bg-zinc-900 rounded-xl p-3">
                      <p className="text-zinc-500 text-xs mb-1">Frequency</p>
                      <p className="text-purple-400 font-black">{workoutPlan.frequency}x/week</p>
                    </div>
                    <div className="bg-zinc-900 rounded-xl p-3">
                      <p className="text-zinc-500 text-xs mb-1">Equipment</p>
                      <p className="text-purple-400 font-black">{workoutPlan.equipmentAccess?.toUpperCase()}</p>
                    </div>
                  </div>
                </div>

                <div className="mb-8">
                  <h3 className="text-xl font-black text-blue-600 mb-4">📅 Weekly Schedule</h3>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {workoutPlan.days.map((dayPlan, idx) => (
                      <div key={idx} className="bg-zinc-800 rounded-2xl p-6 border-l-4 border-blue-600">
                        <div className="flex items-center justify-between mb-4">
                          <h4 className="font-black text-blue-400">{dayPlan.day}</h4>
                          <span className="text-xs bg-blue-900 text-blue-200 px-3 py-1 rounded-full font-bold">{dayPlan.focus}</span>
                        </div>
                        <ul className="space-y-2">
                          {dayPlan.exercises.map((ex, exIdx) => (
                            <li key={exIdx} className="text-zinc-300 text-sm">
                              <div className="flex justify-between">
                                <span className="font-bold">{ex.name}</span>
                                <span className="text-zinc-500 font-bold">{ex.sets}×{ex.reps}</span>
                              </div>
                              <div className="text-zinc-600 text-xs">Rest: {ex.rest}</div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Professional Workout Information */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                  {/* Warm-up & Cool-down */}
                  <div className="bg-zinc-800 rounded-2xl p-6">
                    <h3 className="text-lg font-black text-green-400 mb-4">🏃‍♂️ Warm-up Routine</h3>
                    <ul className="space-y-2">
                      {workoutPlan.warmUp?.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-3">
                          <span className="text-orange-600 font-black mt-1">•</span>
                          <span className="text-zinc-300 text-sm">{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-zinc-800 rounded-2xl p-6">
                    <h3 className="text-lg font-black text-cyan-400 mb-4">🧘‍♂️ Cool-down Routine</h3>
                    <ul className="space-y-2">
                      {workoutPlan.coolDown?.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-3">
                          <span className="text-orange-600 font-black mt-1">•</span>
                          <span className="text-zinc-300 text-sm">{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Recovery Tips & Progression */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                  <div className="bg-zinc-800 rounded-2xl p-6">
                    <h3 className="text-lg font-black text-yellow-400 mb-4">🔄 Recovery Tips</h3>
                    <ul className="space-y-3">
                      {workoutPlan.recoveryTips?.map((tip, idx) => (
                        <li key={idx} className="flex items-start gap-3">
                          <span className="text-orange-600 font-black mt-1">✓</span>
                          <span className="text-zinc-300 text-sm">{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-zinc-800 rounded-2xl p-6">
                    <h3 className="text-lg font-black text-red-400 mb-4">📈 Progression Plan</h3>
                    <p className="text-zinc-300 text-sm leading-relaxed">{workoutPlan.progressionPlan}</p>
                    <div className="mt-4 p-3 bg-red-900/20 border border-red-700 rounded-lg">
                      <p className="text-red-200 text-xs font-bold">💡 Track your progress weekly and adjust weights/reps accordingly.</p>
                    </div>
                  </div>
                </div>

                <div className="bg-zinc-800 rounded-2xl p-6 mb-6">
                  <h3 className="text-lg font-black text-purple-400 mb-4">📝 Important Notes</h3>
                  <p className="text-zinc-300 leading-relaxed">{workoutPlan.notes}</p>
                </div>

                <button 
                  onClick={generateWorkoutPlan}
                  className="w-full bg-blue-600 hover:bg-blue-700 py-3 rounded-xl font-black uppercase transition"
                >
                  🔄 Regenerate Plan
                </button>
              </div>
            )}
          </div>
        )}

        {/* MEMBERSHIP TAB */}
        {dashboardView === 'membership' && (
          <div className="space-y-6">
            <div className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800 rounded-3xl p-10">
              <h2 className="text-3xl font-black text-orange-600 mb-8">🎫 Membership Status</h2>

              {membershipData ? (
                <div className="space-y-6">
                  {/* Membership Status Card */}
                  <div className="bg-zinc-800 rounded-2xl p-6 border-l-4 border-orange-600">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-xl font-black text-white">Current Membership</h3>
                      <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                        membershipData.isActive 
                          ? 'bg-green-600 text-white' 
                          : 'bg-red-600 text-white'
                      }`}>
                        {membershipData.isActive ? 'ACTIVE' : 'EXPIRED'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
                      <div className="bg-zinc-900 rounded-xl p-4">
                        <p className="text-zinc-500 text-xs font-bold mb-1">PLAN</p>
                        <p className="text-orange-400 font-black">{membershipData.planDetails}</p>
                      </div>
                      <div className="bg-zinc-900 rounded-xl p-4">
                        <p className="text-zinc-500 text-xs font-bold mb-1">STARTED</p>
                        <p className="text-blue-400 font-black">{membershipData.paymentDate?.toLocaleDateString()}</p>
                      </div>
                      <div className="bg-zinc-900 rounded-xl p-4">
                        <p className="text-zinc-500 text-xs font-bold mb-1">EXPIRES</p>
                        <p className="text-white font-black">{membershipData.expiryDate.toLocaleDateString()}</p>
                      </div>
                      <div className="bg-zinc-900 rounded-xl p-4">
                        <p className="text-zinc-500 text-xs font-bold mb-1">DAYS LEFT</p>
                        <p className={`font-black ${membershipData.daysLeft <= 7 ? 'text-red-400' : 'text-green-400'}`}>
                          {membershipData.daysLeft} days
                        </p>
                      </div>
                    </div>

                    <div className="bg-zinc-900 rounded-xl p-4">
                      <p className="text-zinc-500 text-xs font-bold mb-2">PAYMENT DETAILS</p>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-zinc-400">Transaction ID</p>
                          <p className="text-white font-mono">{membershipData.paymentId}</p>
                        </div>
                        <div>
                          <p className="text-zinc-400">Amount Paid</p>
                          <p className="text-green-400 font-black">₹{membershipData.amountPaid}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Renewal Section */}
                  {membershipData.daysLeft <= 30 && (
                    <div className="bg-gradient-to-r from-orange-900/50 to-red-900/50 border border-orange-600 rounded-2xl p-6">
                      <h3 className="text-xl font-black text-orange-400 mb-4">🔄 Membership Renewal</h3>
                      <p className="text-zinc-300 mb-6">
                        Your membership expires in {membershipData.daysLeft} days. Renew now to continue your fitness journey without interruption.
                      </p>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                        {[
                          { name: "1 Month Renewal", price: 1500, originalPrice: 2000 },
                          { name: "6 Month Renewal", price: 4500, originalPrice: 5000 },
                          { name: "1 Year Renewal", price: 7000, originalPrice: 8000 }
                        ].map((plan, idx) => (
                          <div key={idx} className="bg-zinc-800 rounded-xl p-4 border border-zinc-700">
                            <h4 className="font-black text-orange-400 mb-2">{plan.name}</h4>
                            <div className="flex items-center gap-2 mb-3">
                              <span className="text-2xl font-black text-green-400">₹{plan.price}</span>
                              <span className="text-sm text-zinc-500 line-through">₹{plan.originalPrice}</span>
                              <span className="text-xs bg-green-600 text-white px-2 py-1 rounded-full font-bold">
                                SAVE ₹{plan.originalPrice - plan.price}
                              </span>
                            </div>
                            <button
                              onClick={() => handleMembershipRenewal(plan)}
                              disabled={renewalLoading}
                              className="w-full bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 py-2 rounded-lg font-black text-white text-sm transition disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {renewalLoading ? 'Processing...' : 'Renew Now'}
                            </button>
                          </div>
                        ))}
                      </div>

                      <div className="bg-blue-900/30 border border-blue-700 rounded-xl p-4">
                        <p className="text-blue-200 text-sm">
                          <span className="font-black">💡 Renewal Benefits:</span> Keep your personalized diet & workout plans, maintain progress tracking, and continue uninterrupted access to all gym facilities.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Membership History */}
                  <div className="bg-zinc-800 rounded-2xl p-6">
                    <h3 className="text-xl font-black text-white mb-4">📋 Membership History</h3>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center py-3 border-b border-zinc-700">
                        <div>
                          <p className="text-white font-bold">{membershipData.planDetails}</p>
                          <p className="text-zinc-500 text-sm">Purchased on {new Date(membershipData.createdAt?.toDate?.() || membershipData.createdAt).toLocaleDateString()}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-green-400 font-black">₹{membershipData.amountPaid}</p>
                          <p className="text-zinc-500 text-xs">{membershipData.paymentId}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-12">
                  <p className="text-4xl mb-4">🎫</p>
                  <h3 className="text-2xl font-black text-zinc-400 mb-4">No Active Membership</h3>
                  <p className="text-zinc-500 mb-6">Purchase a membership to access all features and track your progress.</p>
                  <button 
                    onClick={() => window.location.href = '/subscription'}
                    className="bg-orange-600 hover:bg-orange-700 px-8 py-3 rounded-xl font-black uppercase transition"
                  >
                    Purchase Membership
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );

  return <div className="bg-black min-h-screen flex items-center justify-center text-orange-600 font-black italic">SYNCING LAB...</div>;
};

export default AuthProfile;