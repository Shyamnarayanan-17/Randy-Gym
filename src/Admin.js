import React, { useEffect, useState } from 'react';
import { db } from './firebase';
import { collection, query, orderBy, getDocs, doc, deleteDoc, updateDoc, getDoc, addDoc } from 'firebase/firestore';

function Admin() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loginData, setLoginData] = useState({ username: '', password: '' });
  const [editingMember, setEditingMember] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [addingMember, setAddingMember] = useState(false);
  const [addForm, setAddForm] = useState({
    customerName: '',
    customerPhone: '',
    customerEmail: '',
    customerDob: '',
    customerGender: 'Male',
    customerWeight: '',
    customerHeight: '',
    customerGoal: 'Build Muscle',
    customerDiet: 'Veg',
    customerMealPreferences: 'Normal',
    planDetails: '1 Month Membership',
    amountPaid: 1500
  });

  // Admin credentials
  const ADMIN_USERNAME = 'Randygym_cbr.2';
  const ADMIN_PASSWORD = 'randy2@gym';

  const handleLogin = (e) => {
    e.preventDefault();
    if (loginData.username === ADMIN_USERNAME && loginData.password === ADMIN_PASSWORD) {
      setIsAuthenticated(true);
      localStorage.setItem('adminAuthenticated', 'true');
    } else {
      alert('Invalid credentials');
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    localStorage.removeItem('adminAuthenticated');
  };

  // Check authentication on mount
  useEffect(() => {
    const authStatus = localStorage.getItem('adminAuthenticated');
    if (authStatus === 'true') {
      setIsAuthenticated(true);
    }
  }, []);

  // Helper: Calculate Age from DOB string
  const calculateAge = (dobString) => {
    if (!dobString) return "N/A";
    const birthDate = new Date(dobString);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
    return age;
  };

  // Helper: Calculate Expiry and 10-day Warning
  const getSubscriptionStatus = (startDate, planName) => {
    if (!startDate) return { endStr: "N/A", isExpiring: false, isExpired: false };

    const start = startDate.toDate ? startDate.toDate() : new Date(startDate);
    const end = new Date(start);
    const name = planName.toLowerCase();

    if (name.includes("1 month")) end.setMonth(end.getMonth() + 1);
    else if (name.includes("3 month")) end.setMonth(end.getMonth() + 3);
    else if (name.includes("6 month")) end.setMonth(end.getMonth() + 6);
    else if (name.includes("year")) end.setFullYear(end.getFullYear() + 1);
    else end.setMonth(end.getMonth() + 1);

    const today = new Date();
    const diffDays = Math.ceil((end - today) / (1000 * 60 * 60 * 24));

    return {
      endStr: end.toLocaleDateString(),
      isExpiring: diffDays <= 10 && diffDays >= 0,
      isExpired: diffDays < 0
    };
  };

  const fetchOrders = async () => {
    try {
      const q = query(collection(db, "orders"), orderBy("createdAt", "desc"));
      const querySnapshot = await getDocs(q);
      const ordersData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setOrders(ordersData);
    } catch (error) { console.error("Error:", error); }
    finally { setLoading(false); }
  };

  const handleDelete = async (id) => {
    if (window.confirm("Confirm permanent deletion of this member?")) {
      await deleteDoc(doc(db, "orders", id));
      setOrders(orders.filter(o => o.id !== id));
    }
  };

  const handleEdit = (member) => {
    setEditingMember(member);
    setEditForm({
      customerName: member.customerName || '',
      customerPhone: member.customerPhone || '',
      customerEmail: member.customerEmail || '',
      customerDob: member.customerDob || '',
      customerGender: member.customerGender || 'Male',
      customerWeight: member.customerWeight || '',
      customerHeight: member.customerHeight || '',
      customerGoal: member.customerGoal || 'Build Muscle',
      customerDiet: member.customerDiet || 'Veg',
      customerMealPreferences: member.customerMealPreferences || 'Normal'
    });
  };

  const handleSaveEdit = async () => {
    try {
      await updateDoc(doc(db, "orders", editingMember.id), editForm);
      setOrders(orders.map(o => o.id === editingMember.id ? { ...o, ...editForm } : o));
      setEditingMember(null);
      setEditForm({});
      alert('Member details updated successfully!');
    } catch (error) {
      console.error('Error updating member:', error);
      alert('Failed to update member details');
    }
  };

  const handleCancelEdit = () => {
    setEditingMember(null);
    setEditForm({});
  };

  const handleAddMember = async () => {
    try {
      // Validation
      if (!addForm.customerName || !addForm.customerPhone || !addForm.customerEmail) {
        alert('Please fill in Name, Phone, and Email');
        return;
      }

      // Generate payment ID
      const paymentId = `RND${Date.now().toString().slice(-8)}`;

      const memberData = {
        ...addForm,
        paymentId,
        createdAt: new Date(),
        status: 'completed'
      };

      await addDoc(collection(db, "orders"), memberData);

      // Reset form and close modal
      setAddForm({
        customerName: '',
        customerPhone: '',
        customerEmail: '',
        customerDob: '',
        customerGender: 'Male',
        customerWeight: '',
        customerHeight: '',
        customerGoal: 'Build Muscle',
        customerDiet: 'Veg',
        customerMealPreferences: 'Normal',
        planDetails: '1 Month Membership',
        amountPaid: 1500
      });
      setAddingMember(false);

      // Refresh the orders list
      fetchOrders();

      alert('Member added successfully!');
    } catch (error) {
      console.error('Error adding member:', error);
      alert('Failed to add member');
    }
  };

  const handleCancelAdd = () => {
    setAddingMember(false);
    setAddForm({
      customerName: '',
      customerPhone: '',
      customerEmail: '',
      customerDob: '',
      customerGender: 'Male',
      customerWeight: '',
      customerHeight: '',
      customerGoal: 'Build Muscle',
      customerDiet: 'Veg',
      customerMealPreferences: 'Normal',
      planDetails: '1 Month Membership',
      amountPaid: 1500
    });
  };

  useEffect(() => {
    if (isAuthenticated) {
      fetchOrders();
    }
  }, [isAuthenticated]);

  // Login Screen
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-black text-orange-600 italic mb-2">Randy<span className="text-white">Gym</span></h1>
            <p className="text-slate-400 text-sm font-bold">Admin Portal</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-6">
            <div>
              <label className="text-slate-400 text-xs font-bold uppercase mb-2 block">Username</label>
              <input
                type="text"
                value={loginData.username}
                onChange={(e) => setLoginData({...loginData, username: e.target.value})}
                className="w-full p-4 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:border-orange-600 focus:outline-none transition"
                placeholder="Enter username"
                required
              />
            </div>

            <div>
              <label className="text-slate-400 text-xs font-bold uppercase mb-2 block">Password</label>
              <input
                type="password"
                value={loginData.password}
                onChange={(e) => setLoginData({...loginData, password: e.target.value})}
                className="w-full p-4 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:border-orange-600 focus:outline-none transition"
                placeholder="Enter password"
                required
              />
            </div>

            <button
              type="submit"
              className="w-full bg-gradient-to-r from-orange-600 to-orange-700 hover:from-orange-700 hover:to-orange-800 py-4 rounded-xl font-black uppercase text-white transition"
            >
              Access Portal
            </button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-slate-500 text-xs">Secure admin access required</p>
          </div>
        </div>
      </div>
    );
  }

  if (loading) return <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white font-black italic">SYNCING PORTAL...</div>;

  return (
    <div className="min-h-screen bg-slate-950 p-6 text-white font-sans">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-end mb-10 border-l-8 border-orange-600 pl-6">
          <h1 className="text-4xl font-black uppercase italic tracking-tighter leading-none">
            RANDY GYM <span className="text-orange-600">MANAGEMENT PORTAL</span>
          </h1>
          <div className="flex items-center gap-6">
            <div className="text-right">
              <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Active Database</p>
              <p className="text-3xl font-black text-white italic">{orders.length} <span className="text-orange-600 text-sm">MEMBERS</span></p>
            </div>
            <button
              onClick={() => setAddingMember(true)}
              className="bg-green-600 hover:bg-green-700 px-6 py-2 rounded-xl font-black text-xs uppercase transition"
            >
              + Add Member
            </button>
            <button
              onClick={handleLogout}
              className="bg-red-600 hover:bg-red-700 px-6 py-2 rounded-xl font-black text-xs uppercase transition"
            >
              Logout
            </button>
          </div>
        </div>

        {/* Add Member Modal */}
        {addingMember && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-6 z-50">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
              <h2 className="text-2xl font-black text-orange-600 mb-6">➕ Add New Member</h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="text-slate-400 text-xs font-bold uppercase mb-2 block">Full Name *</label>
                  <input
                    type="text"
                    value={addForm.customerName}
                    onChange={(e) => setAddForm({...addForm, customerName: e.target.value})}
                    className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:border-orange-600 focus:outline-none transition"
                    placeholder="Enter full name"
                    required
                  />
                </div>

                <div>
                  <label className="text-slate-400 text-xs font-bold uppercase mb-2 block">Phone Number *</label>
                  <input
                    type="tel"
                    value={addForm.customerPhone}
                    onChange={(e) => setAddForm({...addForm, customerPhone: e.target.value})}
                    className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:border-orange-600 focus:outline-none transition"
                    placeholder="Enter phone number"
                    required
                  />
                </div>

                <div>
                  <label className="text-slate-400 text-xs font-bold uppercase mb-2 block">Email Address *</label>
                  <input
                    type="email"
                    value={addForm.customerEmail}
                    onChange={(e) => setAddForm({...addForm, customerEmail: e.target.value})}
                    className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:border-orange-600 focus:outline-none transition"
                    placeholder="Enter email address"
                    required
                  />
                </div>

                <div>
                  <label className="text-slate-400 text-xs font-bold uppercase mb-2 block">Date of Birth</label>
                  <input
                    type="date"
                    value={addForm.customerDob}
                    onChange={(e) => setAddForm({...addForm, customerDob: e.target.value})}
                    className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white focus:border-orange-600 focus:outline-none transition"
                  />
                </div>

                <div>
                  <label className="text-slate-400 text-xs font-bold uppercase mb-2 block">Gender</label>
                  <select
                    value={addForm.customerGender}
                    onChange={(e) => setAddForm({...addForm, customerGender: e.target.value})}
                    className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white focus:border-orange-600 focus:outline-none transition"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-400 text-xs font-bold uppercase mb-2 block">Weight (kg)</label>
                  <input
                    type="number"
                    value={addForm.customerWeight}
                    onChange={(e) => setAddForm({...addForm, customerWeight: e.target.value})}
                    className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:border-orange-600 focus:outline-none transition"
                    placeholder="75"
                  />
                </div>

                <div>
                  <label className="text-slate-400 text-xs font-bold uppercase mb-2 block">Height (cm)</label>
                  <input
                    type="number"
                    value={addForm.customerHeight}
                    onChange={(e) => setAddForm({...addForm, customerHeight: e.target.value})}
                    className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:border-orange-600 focus:outline-none transition"
                    placeholder="175"
                  />
                </div>

                <div>
                  <label className="text-slate-400 text-xs font-bold uppercase mb-2 block">Fitness Goal</label>
                  <select
                    value={addForm.customerGoal}
                    onChange={(e) => setAddForm({...addForm, customerGoal: e.target.value})}
                    className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white focus:border-orange-600 focus:outline-none transition"
                  >
                    <option value="Build Muscle">Build Muscle</option>
                    <option value="Lose Weight">Lose Weight</option>
                    <option value="Stay Fit">Stay Fit</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-400 text-xs font-bold uppercase mb-2 block">Diet Type</label>
                  <select
                    value={addForm.customerDiet}
                    onChange={(e) => setAddForm({...addForm, customerDiet: e.target.value})}
                    className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white focus:border-orange-600 focus:outline-none transition"
                  >
                    <option value="Veg">Vegetarian</option>
                    <option value="Non-Veg">Non-Vegetarian</option>
                    <option value="Both">Both</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-400 text-xs font-bold uppercase mb-2 block">Meal Preferences</label>
                  <select
                    value={addForm.customerMealPreferences}
                    onChange={(e) => setAddForm({...addForm, customerMealPreferences: e.target.value})}
                    className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white focus:border-orange-600 focus:outline-none transition"
                  >
                    <option value="Normal">Normal</option>
                    <option value="Light">Light</option>
                    <option value="Spicy">Spicy</option>
                    <option value="Bland">Bland</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-400 text-xs font-bold uppercase mb-2 block">Membership Plan</label>
                  <select
                    value={addForm.planDetails}
                    onChange={(e) => {
                      const plan = e.target.value;
                      let amount = 1500; // Default 1 month
                      if (plan.includes('3 Month')) amount = 4000;
                      else if (plan.includes('6 Month')) amount = 7000;
                      else if (plan.includes('1 Year')) amount = 10000;
                      setAddForm({...addForm, planDetails: plan, amountPaid: amount});
                    }}
                    className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white focus:border-orange-600 focus:outline-none transition"
                  >
                    <option value="1 Month Membership">1 Month Membership</option>
                    <option value="3 Month Membership">3 Month Membership</option>
                    <option value="6 Month Membership">6 Month Membership</option>
                    <option value="1 Year Membership">1 Year Membership</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-400 text-xs font-bold uppercase mb-2 block">Amount Paid (₹)</label>
                  <input
                    type="number"
                    value={addForm.amountPaid}
                    onChange={(e) => setAddForm({...addForm, amountPaid: parseInt(e.target.value) || 0})}
                    className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:border-orange-600 focus:outline-none transition"
                    placeholder="1500"
                  />
                </div>
              </div>

              <div className="flex gap-4 mt-8">
                <button
                  onClick={handleAddMember}
                  className="flex-1 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 py-3 rounded-xl font-black uppercase text-white transition"
                >
                  Add Member
                </button>
                <button
                  onClick={handleCancelAdd}
                  className="flex-1 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 py-3 rounded-xl font-black uppercase text-white transition"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Edit Modal */}
        {editingMember && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-6 z-50">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <h2 className="text-2xl font-black text-orange-600 mb-6">Edit Member Details</h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="text-slate-400 text-xs font-bold uppercase mb-2 block">Full Name</label>
                  <input
                    type="text"
                    value={editForm.customerName}
                    onChange={(e) => setEditForm({...editForm, customerName: e.target.value})}
                    className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:border-orange-600 focus:outline-none transition"
                  />
                </div>

                <div>
                  <label className="text-slate-400 text-xs font-bold uppercase mb-2 block">Phone</label>
                  <input
                    type="tel"
                    value={editForm.customerPhone}
                    onChange={(e) => setEditForm({...editForm, customerPhone: e.target.value})}
                    className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:border-orange-600 focus:outline-none transition"
                  />
                </div>

                <div>
                  <label className="text-slate-400 text-xs font-bold uppercase mb-2 block">Email</label>
                  <input
                    type="email"
                    value={editForm.customerEmail}
                    onChange={(e) => setEditForm({...editForm, customerEmail: e.target.value})}
                    className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:border-orange-600 focus:outline-none transition"
                  />
                </div>

                <div>
                  <label className="text-slate-400 text-xs font-bold uppercase mb-2 block">Date of Birth</label>
                  <input
                    type="date"
                    value={editForm.customerDob}
                    onChange={(e) => setEditForm({...editForm, customerDob: e.target.value})}
                    className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white focus:border-orange-600 focus:outline-none transition"
                  />
                </div>

                <div>
                  <label className="text-slate-400 text-xs font-bold uppercase mb-2 block">Gender</label>
                  <select
                    value={editForm.customerGender}
                    onChange={(e) => setEditForm({...editForm, customerGender: e.target.value})}
                    className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white focus:border-orange-600 focus:outline-none transition"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-400 text-xs font-bold uppercase mb-2 block">Weight (kg)</label>
                  <input
                    type="number"
                    value={editForm.customerWeight}
                    onChange={(e) => setEditForm({...editForm, customerWeight: e.target.value})}
                    className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:border-orange-600 focus:outline-none transition"
                    placeholder="75"
                  />
                </div>

                <div>
                  <label className="text-slate-400 text-xs font-bold uppercase mb-2 block">Height (cm)</label>
                  <input
                    type="number"
                    value={editForm.customerHeight}
                    onChange={(e) => setEditForm({...editForm, customerHeight: e.target.value})}
                    className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:border-orange-600 focus:outline-none transition"
                    placeholder="175"
                  />
                </div>

                <div>
                  <label className="text-slate-400 text-xs font-bold uppercase mb-2 block">Fitness Goal</label>
                  <select
                    value={editForm.customerGoal}
                    onChange={(e) => setEditForm({...editForm, customerGoal: e.target.value})}
                    className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white focus:border-orange-600 focus:outline-none transition"
                  >
                    <option value="Build Muscle">Build Muscle</option>
                    <option value="Lose Weight">Lose Weight</option>
                    <option value="Stay Fit">Stay Fit</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-400 text-xs font-bold uppercase mb-2 block">Diet Type</label>
                  <select
                    value={editForm.customerDiet}
                    onChange={(e) => setEditForm({...editForm, customerDiet: e.target.value})}
                    className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white focus:border-orange-600 focus:outline-none transition"
                  >
                    <option value="Veg">Vegetarian</option>
                    <option value="Non-Veg">Non-Vegetarian</option>
                    <option value="Both">Both</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-400 text-xs font-bold uppercase mb-2 block">Meal Preferences</label>
                  <select
                    value={editForm.customerMealPreferences}
                    onChange={(e) => setEditForm({...editForm, customerMealPreferences: e.target.value})}
                    className="w-full p-3 bg-slate-800 border border-slate-700 rounded-xl text-white focus:border-orange-600 focus:outline-none transition"
                  >
                    <option value="Normal">Normal</option>
                    <option value="Light">Light</option>
                    <option value="Spicy">Spicy</option>
                    <option value="Bland">Bland</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-4 mt-8">
                <button
                  onClick={handleSaveEdit}
                  className="flex-1 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 py-3 rounded-xl font-black uppercase text-white transition"
                >
                  Save Changes
                </button>
                <button
                  onClick={handleCancelEdit}
                  className="flex-1 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 py-3 rounded-xl font-black uppercase text-white transition"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="bg-slate-900 border border-slate-800 rounded-[3rem] overflow-hidden shadow-2xl">
          <table className="w-full text-left">
            <thead className="bg-slate-800/50 text-gray-500 text-[10px] font-black uppercase tracking-widest">
              <tr>
                <th className="p-6">Member Profile</th>
                <th className="p-6">Status</th>
                <th className="p-6">Subscription</th>
                <th className="p-6">Revenue</th>
                <th className="p-6 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {orders.map((order) => {
                const status = getSubscriptionStatus(order.createdAt, order.planDetails);
                return (
                  <tr key={order.id} className="hover:bg-white/5 transition-all group">
                    <td className="p-6">
                      <p className="font-black uppercase text-sm group-hover:text-orange-500 transition-colors">{order.customerName}</p>
                      <p className="text-[10px] text-gray-500 font-bold mb-2">{order.customerPhone}</p>
                      <div className="flex gap-2">
                        <span className="bg-slate-800 text-orange-500 text-[9px] px-2 py-0.5 rounded font-black uppercase">{order.customerGender || 'N/A'}</span>
                        <span className="bg-slate-800 text-gray-400 text-[9px] px-2 py-0.5 rounded font-black uppercase">Age: {calculateAge(order.customerDob)}</span>
                      </div>
                    </td>
                    <td className="p-6">
                      {status.isExpired ? (
                        <span className="bg-red-600/10 text-red-500 border border-red-500/30 text-[9px] px-3 py-1 rounded-full font-black uppercase tracking-tighter">Expired</span>
                      ) : status.isExpiring ? (
                        <span className="bg-orange-600 text-white text-[9px] px-3 py-1 rounded-full font-black uppercase animate-pulse shadow-lg shadow-orange-600/20">Expiring Soon</span>
                      ) : (
                        <span className="bg-green-600/10 text-green-500 border border-green-500/30 text-[9px] px-3 py-1 rounded-full font-black uppercase tracking-tighter">Active</span>
                      )}
                    </td>
                    <td className="p-6">
                      <p className="text-[10px] font-black text-white uppercase italic">{order.planDetails}</p>
                      <p className="text-[10px] font-bold text-gray-500">ENDS: {status.endStr}</p>
                    </td>
                    <td className="p-6">
                      <p className="text-xl font-black italic text-white tracking-tighter">₹{order.amountPaid}</p>
                      <p className="text-[9px] text-gray-600 font-mono uppercase leading-none">{order.paymentId}</p>
                    </td>
                    <td className="p-6 text-center">
                      <div className="flex gap-2 justify-center">
                        <button
                          onClick={() => handleEdit(order)}
                          className="text-blue-600 hover:bg-blue-600 hover:text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase transition-all border border-blue-600/20 active:scale-90"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(order.id)}
                          className="text-red-600 hover:bg-red-600 hover:text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase transition-all border border-red-600/20 active:scale-90"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default Admin;