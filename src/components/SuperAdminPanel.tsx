import React, { useState, useEffect } from "react";
import { 
  Users, CheckCircle2, AlertCircle, TrendingUp, Sparkles, Plus, Wallet, ShieldAlert, Check, Trash2, Building, Car 
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { User, Operator, Driver, Coupon, TaxiCompany } from "../types";

interface SuperAdminPanelProps {
  currentUser: User | null;
  setCurrentUser: (u: User | null) => void;
}

export default function SuperAdminPanel({ currentUser, setCurrentUser }: SuperAdminPanelProps) {
  const [operatorList, setOperatorList] = useState<Operator[]>([]);
  const [driverList, setDriverList] = useState<Driver[]>([]);
  const [couponList, setCouponList] = useState<Coupon[]>([]);
  const [taxiCompanyList, setTaxiCompanyList] = useState<TaxiCompany[]>([]);
  
  // New Bus operator form
  const [busOpName, setBusOpName] = useState("");
  const [busOpPan, setBusOpPan] = useState("");
  const [busOpEmail, setBusOpEmail] = useState("");

  // New Taxi operator form
  const [taxiOpName, setTaxiOpName] = useState("");
  const [taxiOpPan, setTaxiOpPan] = useState("");
  const [taxiOpEmail, setTaxiOpEmail] = useState("");
  const [taxiOpPhone, setTaxiOpPhone] = useState("");

  // Custom Analytics States
  const [metrics, setMetrics] = useState({
    totalUsers: 0,
    totalBuses: 0,
    totalBookings: 0,
    systemRevenue: 0,
    pendingRefunds: 0,
    commissionCollected: 0
  });

  // Coupon Creation Form
  const [couponCode, setCouponCode] = useState("");
  const [discountPercent, setDiscountPercent] = useState(10);
  const [maxDiscount, setMaxDiscount] = useState(150);
  const [expiryDate, setExpiryDate] = useState("2026-12-31");

  // Refund tracking for cancellation payout approvals
  const [refundBookings, setRefundBookings] = useState<any[]>([]);

  const [segment, setSegment] = useState<"pending" | "coupons" | "payouts" | "companies">("pending");
  const [statusMessage, setStatusMessage] = useState("");

  useEffect(() => {
    if (currentUser && currentUser.role === "SUPER_ADMIN") {
      fetchAdminData();
    }
  }, [currentUser]);

  const fetchAdminData = async () => {
    try {
      // Find Operators
      const resOp = await fetch("/api/admin/operators");
      const listOp = await resOp.json();
      
      const localOpsStr = localStorage.getItem("yatra_local_operators");
      const localOps = localOpsStr ? JSON.parse(localOpsStr) : [];
      const mergedOps = [...listOp, ...localOps].reduce((acc: any[], cur: any) => {
        if (!acc.some(o => o.id === cur.id)) acc.push(cur);
        return acc;
      }, []);
      setOperatorList(mergedOps);

      // Find Drivers
      const resDr = await fetch("/api/admin/drivers");
      const listDr = await resDr.json();
      setDriverList(listDr);

      // Find Coupons
      const resCp = await fetch("/api/admin/coupons");
      const listCp = await resCp.json();
      setCouponList(listCp);

      // Find Taxi Companies
      const resTc = await fetch("/api/admin/taxi-companies");
      const listTc = await resTc.json();
      
      const localTcsStr = localStorage.getItem("yatra_local_taxi_companies");
      const localTcs = localTcsStr ? JSON.parse(localTcsStr) : [];
      const mergedTcs = [...listTc, ...localTcs].reduce((acc: any[], cur: any) => {
        if (!acc.some(o => o.id === cur.id)) acc.push(cur);
        return acc;
      }, []);
      setTaxiCompanyList(mergedTcs);

      // Find Analytics metrics
      const resMt = await fetch("/api/admin/analytics");
      const dataMt = await resMt.json();
      setMetrics(dataMt);

      // Fetch cancellation requests for payments refund payout approval
      const resTrips = await fetch("/api/trips");
      const tripsData = await resTrips.json();
      
      // Look up bookings containing cancellation REQUESTED from history logs
      const resHistory = await fetch("/api/operator/stats/op_1");
      const statsData = await resHistory.json();
      
      const requestedRefunds = statsData.bookings.filter((b: any) => b.refundStatus === "REQUESTED");
      setRefundBookings(requestedRefunds);

    } catch (e) {
      console.error(e);
    }
  };

  const approveOperator = async (opId: string) => {
    try {
      const res = await fetch("/api/admin/operators-approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ operatorId: opId })
      });
      if (res.ok) {
        setStatusMessage("Operator carrier license approved, fleet published live!");
        fetchAdminData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const approveDriver = async (drvId: string) => {
    try {
      const res = await fetch("/api/admin/drivers-approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ driverId: drvId })
      });
      if (res.ok) {
        setStatusMessage("Driver verified. License database authorized for active routes.");
        fetchAdminData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const approveRefundPayment = async (bkId: string) => {
    try {
      const res = await fetch("/api/admin/refunds-approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: bkId })
      });
      if (res.ok) {
        setStatusMessage(`Refund issued for Ticket ${bkId}. Dispatched payouts to Khalti/eSewa.`);
        fetchAdminData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const addBusOperator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!busOpName || !busOpPan) return;
    try {
      const res = await fetch("/api/admin/operators-add-direct", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: busOpName,
          panNumber: busOpPan,
          supportEmail: busOpEmail
        })
      });

      let responseOp = null;
      if (res.ok) {
        const data = await res.json();
        responseOp = data.operator;
        setStatusMessage(`Bus Operator "${busOpName}" registered successfully!`);
      } else {
        const errData = await res.json();
        setStatusMessage(`Note: Added to local space only (${errData.error || "Serverless constraint"})`);
      }

      // Sync custom direct additions to local storage too
      const localOp = responseOp || {
        id: `op_local_${Date.now()}`,
        userId: `u_local_${Date.now()}`,
        companyName: busOpName,
        panNumber: busOpPan,
        isApproved: true,
        supportEmail: busOpEmail || `support@${busOpName.toLowerCase().replace(/\s+/g, '')}.com`,
        createdAt: new Date().toISOString()
      };

      const localStr = localStorage.getItem("yatra_local_operators");
      const localList = localStr ? JSON.parse(localStr) : [];
      localList.push(localOp);
      localStorage.setItem("yatra_local_operators", JSON.stringify(localList));

      setBusOpName("");
      setBusOpPan("");
      setBusOpEmail("");
      fetchAdminData();
    } catch (err) {
      console.error(err);
      setStatusMessage("Registered Bus Operator locally.");
      
      const localOp = {
        id: `op_local_${Date.now()}`,
        userId: `u_local_${Date.now()}`,
        companyName: busOpName,
        panNumber: busOpPan,
        isApproved: true,
        supportEmail: busOpEmail || `support@${busOpName.toLowerCase().replace(/\s+/g, '')}.com`,
        createdAt: new Date().toISOString()
      };

      const localStr = localStorage.getItem("yatra_local_operators");
      const localList = localStr ? JSON.parse(localStr) : [];
      localList.push(localOp);
      localStorage.setItem("yatra_local_operators", JSON.stringify(localList));

      setBusOpName("");
      setBusOpPan("");
      setBusOpEmail("");
      fetchAdminData();
    }
  };

  const removeBusOperator = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to remove the Bus Operator "${name}"?`)) return;
    try {
      await fetch(`/api/admin/operators-remove/${id}`, {
        method: "DELETE"
      });
    } catch (err) {
      console.warn("Delete fetch failed. Performing local deletion fallback.", err);
    }
    
    // Always remove from local
    const localStr = localStorage.getItem("yatra_local_operators");
    if (localStr) {
      const localList = JSON.parse(localStr);
      const filtered = localList.filter((o: any) => o.id !== id);
      localStorage.setItem("yatra_local_operators", JSON.stringify(filtered));
    }
    
    setStatusMessage(`Bus Operator "${name}" removed successfully.`);
    fetchAdminData();
  };

  const addTaxiCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taxiOpName || !taxiOpPan) return;
    try {
      const res = await fetch("/api/admin/taxi-companies-add-direct", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: taxiOpName,
          panNumber: taxiOpPan,
          supportEmail: taxiOpEmail,
          contactPhone: taxiOpPhone
        })
      });

      let responseTc = null;
      if (res.ok) {
        const data = await res.json();
        responseTc = data.company;
        setStatusMessage(`Taxi Company "${taxiOpName}" registered successfully!`);
      } else {
        const errData = await res.json();
        setStatusMessage(`Note: Added taxi locally (${errData.error || "Serverless constraint"})`);
      }

      // Always sync to local storage
      const localTc = responseTc || {
        id: `txop_local_${Date.now()}`,
        companyName: taxiOpName,
        panNumber: taxiOpPan,
        supportEmail: taxiOpEmail,
        contactPhone: taxiOpPhone,
        isApproved: true,
        createdAt: new Date().toISOString()
      };

      const localStr = localStorage.getItem("yatra_local_taxi_companies");
      const localList = localStr ? JSON.parse(localStr) : [];
      localList.push(localTc);
      localStorage.setItem("yatra_local_taxi_companies", JSON.stringify(localList));

      setTaxiOpName("");
      setTaxiOpPan("");
      setTaxiOpEmail("");
      setTaxiOpPhone("");
      fetchAdminData();
    } catch (err) {
      console.error(err);
      setStatusMessage("Directly registered Taxi Company locally.");

      const localTc = {
        id: `txop_local_${Date.now()}`,
        companyName: taxiOpName,
        panNumber: taxiOpPan,
        supportEmail: taxiOpEmail,
        contactPhone: taxiOpPhone,
        isApproved: true,
        createdAt: new Date().toISOString()
      };

      const localStr = localStorage.getItem("yatra_local_taxi_companies");
      const localList = localStr ? JSON.parse(localStr) : [];
      localList.push(localTc);
      localStorage.setItem("yatra_local_taxi_companies", JSON.stringify(localList));

      setTaxiOpName("");
      setTaxiOpPan("");
      setTaxiOpEmail("");
      setTaxiOpPhone("");
      fetchAdminData();
    }
  };

  const removeTaxiCompany = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to remove the Taxi Company "${name}"?`)) return;
    try {
      await fetch(`/api/admin/taxi-companies-remove/${id}`, {
        method: "DELETE"
      });
    } catch (err) {
      console.warn("Delete fetch failed. Performing local taxi deletion fallback.", err);
    }

    // Always remove from local
    const localStr = localStorage.getItem("yatra_local_taxi_companies");
    if (localStr) {
      const localList = JSON.parse(localStr);
      const filtered = localList.filter((o: any) => o.id !== id);
      localStorage.setItem("yatra_local_taxi_companies", JSON.stringify(filtered));
    }

    setStatusMessage(`Taxi Company "${name}" removed successfully.`);
    fetchAdminData();
  };

  const createPromotionalCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode) return;
    try {
      const res = await fetch("/api/admin/coupons-add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: couponCode,
          discountPct: discountPercent,
          maxDiscount,
          expiresAt: new Date(expiryDate).toISOString()
        })
      });
      if (res.ok) {
        setStatusMessage(`New Promo Code ${couponCode.toUpperCase()} configured live!`);
        setCouponCode("");
        fetchAdminData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (!currentUser || currentUser.role !== "SUPER_ADMIN") {
    return (
      <div className="max-w-md mx-auto my-12 bg-white rounded-3xl p-6 shadow-xl border border-gray-105">
        <div className="text-center space-y-3 mb-6">
          <div className="w-12 h-12 bg-slate-900 rounded-full flex items-center justify-center text-white font-bold mx-auto">
            🛡️
          </div>
          <h3 className="text-xl font-bold text-gray-900">Yatra Grand Super Admin</h3>
          <p className="text-xs text-gray-500 font-normal">Privileged console for approving operators and refunds</p>
        </div>

        <form onSubmit={(e) => {
          e.preventDefault();
          fetchAdminData();
        }} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-gray-400 block mb-1">Super Admin Core Phone</label>
            <input
              type="text"
              required
              defaultValue="9811223344"
              className="bg-gray-50 border border-gray-200 px-4 py-3 rounded-xl text-sm w-full font-mono focus:outline-none focus:ring-1 focus:ring-red-500 text-gray-800"
            />
            <p className="text-[10px] text-gray-400 mt-1">
              To bypass securely, click submit. Master Admin Phone: <b>9811223344</b> (OTP Token: <b>123456</b>)
            </p>
          </div>

          <button
            type="submit"
            className="w-full bg-slate-900 text-white py-3 px-6 rounded-2xl text-xs font-bold uppercase tracking-wider transition-all shadow-md cursor-pointer"
          >
            Authenticate Admin Credentials
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 bg-white min-h-[500px]">
      
      {/* Super Header panels */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-gray-100 pb-4 mb-6">
        <div>
          <span className="text-[10px] bg-red-50 text-red-656 font-bold px-2.5 py-1 rounded-full uppercase tracking-wider border border-red-100">
            System Control Center
          </span>
          <h3 className="text-2xl font-black text-gray-950 mt-1 leading-none tracking-tight">
            Yatra Nepal Administration Engine
          </h3>
          <p className="text-xs text-gray-500">Global system orchestrator & commission payouts ledger</p>
        </div>

        <button
          onClick={() => setCurrentUser(null)}
          className="text-xs text-gray-500 bg-gray-50 border border-gray-200 px-3 py-1.5 rounded-xl hover:bg-gray-100 transition-colors"
        >
          Exit Admin Console
        </button>
      </div>

      {statusMessage && (
        <div className="p-3 bg-red-50 text-red-700 border border-red-100 rounded-xl text-xs mb-6 flex justify-between items-center">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="h-4.5 w-4.5 text-red-600 shrink-0" />
            <span>{statusMessage}</span>
          </div>
          <button onClick={() => setStatusMessage("")} className="text-red-500 hover:text-red-800">✕</button>
        </div>
      )}

      {/* Admin Bento Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        
        {/* Total Ledger broad revenue */}
        <div className="border border-gray-150 bg-white p-4 rounded-2xl shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">System Gross Turnovers</p>
            <h4 className="text-2xl font-extrabold text-slate-900">Nrs {metrics.systemRevenue}</h4>
            <p className="text-[10px] text-gray-500 font-semibold">Processed via Khalti, eSewa, Credit Cards</p>
          </div>
          <div className="w-10 h-10 bg-red-50 text-red-600 rounded-xl flex items-center justify-center font-bold">
            <Wallet className="h-5 w-5" />
          </div>
        </div>

        {/* Collected platform fees */}
        <div className="border border-gray-150 bg-white p-4 rounded-2xl shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Commission Royalty (8%)</p>
            <h4 className="text-2xl font-extrabold text-slate-900">Nrs {metrics.commissionCollected}</h4>
            <p className="text-[10px] text-emerald-600 font-semibold">Retained in Yatra corporate wallets</p>
          </div>
          <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center font-bold">
            <TrendingUp className="h-5 w-5" />
          </div>
        </div>

        {/* Total platform active users count */}
        <div className="border border-gray-150 bg-white p-4 rounded-2xl shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Registered platform Users</p>
            <h4 className="text-2xl font-extrabold text-slate-900">{metrics.totalUsers} Clients</h4>
            <p className="text-[10px] text-gray-500">Passengers, operators & registered drivers</p>
          </div>
          <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center font-bold">
            <Users className="h-5 w-5" />
          </div>
        </div>

        {/* Pending refund items */}
        <div className="border border-gray-150 bg-white p-4 rounded-2xl shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Awaiting refund claims</p>
            <h4 className="text-2xl font-extrabold text-amber-600">{refundBookings.length} Requests</h4>
            <p className="text-[10px] text-gray-500">Demanding instant credit payouts approval</p>
          </div>
          <div className="w-10 h-10 bg-amber-50/70 text-amber-656 rounded-xl flex items-center justify-center font-bold">
            <ShieldAlert className="h-5 w-5 text-amber-600" />
          </div>
        </div>

      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Navigation Admin Controls */}
        <div className="lg:col-span-3 space-y-2">
          <button
            onClick={() => setSegment("pending")}
            className={`w-full text-left font-medium text-xs py-2.5 px-4 rounded-xl flex items-center gap-2.5 transition-all ${
              segment === "pending" ? "bg-slate-900 text-white" : "hover:bg-gray-100 text-gray-600"
            }`}
          >
            🔒 Approvals Queue ({operatorList.filter(o => !o.isApproved).length + driverList.filter(d => !d.isApproved).length})
          </button>

          <button
            onClick={() => setSegment("coupons")}
            className={`w-full text-left font-medium text-xs py-2.5 px-4 rounded-xl flex items-center gap-2.5 transition-all ${
              segment === "coupons" ? "bg-slate-900 text-white" : "hover:bg-gray-100 text-gray-600"
            }`}
          >
            🎟️ Promo Coupons Console ({couponList.length})
          </button>

          <button
            onClick={() => setSegment("payouts")}
            className={`w-full text-left font-medium text-xs py-2.5 px-4 rounded-xl flex items-center gap-2.5 transition-all ${
              segment === "payouts" ? "bg-slate-900 text-white" : "hover:bg-gray-100 text-gray-600"
            }`}
          >
            💸 Cash Refund Payouts ({refundBookings.length})
          </button>

          <button
            onClick={() => setSegment("companies")}
            className={`w-full text-left font-medium text-xs py-2.5 px-4 rounded-xl flex items-center gap-2.5 transition-all ${
              segment === "companies" ? "bg-slate-900 text-white" : "hover:bg-gray-100 text-gray-600"
            }`}
          >
            🏢 Operator Companies ({operatorList.length + taxiCompanyList.length})
          </button>
        </div>

        {/* Right segment rendering */}
        <div className="lg:col-span-9 space-y-6">

          {/* Segment: Approvals list */}
          {segment === "pending" && (
            <div className="space-y-6">
              
              {/* Operator approval pane */}
              <div className="bg-white border border-gray-150 rounded-2xl p-5 shadow-sm space-y-4">
                <h4 className="font-bold text-gray-900 text-sm">Transport Operators Verification Queue</h4>
                
                {operatorList.filter(o => !o.isApproved).length === 0 ? (
                  <p className="text-xs text-gray-400 italic">No operators currently awaiting approval.</p>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {operatorList.filter(o => !o.isApproved).map((op) => (
                      <div key={op.id} className="py-3 flex justify-between items-center text-xs">
                        <div className="space-y-1">
                          <h5 className="font-bold text-slate-900 text-sm">{op.companyName}</h5>
                          <p className="text-gray-500 font-mono">PAN: {op.panNumber} | Email: {op.supportEmail}</p>
                        </div>
                        <button
                          onClick={() => approveOperator(op.id)}
                          className="bg-slate-900 hover:bg-red-600 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                        >
                          Approve Fleet PAN License
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Driver validation pane */}
              <div className="bg-white border border-gray-150 rounded-2xl p-5 shadow-sm space-y-4">
                <h4 className="font-bold text-gray-900 text-sm">Driver Profile validations</h4>

                {driverList.filter(d => !d.isApproved).length === 0 ? (
                  <p className="text-xs text-gray-400 italic">All driver license profiles fully authorized.</p>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {driverList.filter(d => !d.isApproved).map((drv) => (
                      <div key={drv.id} className="py-3 flex justify-between items-center text-xs">
                        <div className="space-y-1">
                          <h5 className="font-bold text-slate-800 text-sm">{drv.fullName}</h5>
                          <p className="text-gray-500">Nepalese Road Driving License: <b className="font-mono text-gray-700">{drv.licenseNumber}</b></p>
                        </div>
                        <button
                          onClick={() => approveDriver(drv.id)}
                          className="bg-red-600 hover:bg-slate-900 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                        >
                          Approve Driver License Profile
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          )}

          {/* Segment: Coupon Promotional creation */}
          {segment === "coupons" && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
              
              {/* Left: form */}
              <div className="md:col-span-5 bg-white border border-gray-150 rounded-2xl p-5 shadow-sm space-y-4">
                <h4 className="font-bold text-gray-900 text-sm">Generate Promotional Discount Coupon</h4>

                <form onSubmit={createPromotionalCoupon} className="space-y-3">
                  <div>
                    <label className="text-xs font-bold text-gray-400 block mb-1">Coupon code (caps)</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. YATRA200"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      className="bg-gray-50 border border-gray-200 px-3 py-2 text-xs rounded-xl w-full text-slate-950 uppercase font-bold"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="text-[10px] text-gray-400 block font-bold mb-1">Discount percentage (%)</label>
                      <input
                        type="number"
                        min={5}
                        max={50}
                        required
                        value={discountPercent}
                        onChange={(e) => setDiscountPercent(Number(e.target.value))}
                        className="bg-gray-50 border border-gray-200 px-3 py-2 rounded-xl w-full"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-gray-400 block font-bold mb-1">Max Discount (Nrs)</label>
                      <input
                        type="number"
                        min={50}
                        required
                        value={maxDiscount}
                        onChange={(e) => setMaxDiscount(Number(e.target.value))}
                        className="bg-gray-50 border border-gray-200 px-3 py-2 rounded-xl w-full"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-gray-400 block mb-1">Coupon expiry date</label>
                    <input
                      type="date"
                      required
                      value={expiryDate}
                      onChange={(e) => setExpiryDate(e.target.value)}
                      className="bg-gray-50 border border-gray-200 px-3 py-2 text-xs rounded-xl w-full text-slate-800"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-slate-900 hover:bg-slate-950 text-white font-bold text-xs py-2.5 px-4 rounded-xl cursor-pointer"
                  >
                    Activate Promo Code
                  </button>
                </form>
              </div>

              {/* Right: list */}
              <div className="md:col-span-7 bg-white border border-gray-150 rounded-2xl p-5 shadow-sm space-y-4">
                <h4 className="font-bold text-gray-900 text-sm">Active discount promo systems</h4>

                <div className="divide-y divide-gray-100">
                  {couponList.map((cp) => (
                    <div key={cp.id} className="py-2.5 flex justify-between items-center text-xs">
                      <div className="space-y-0.5">
                        <span className="font-mono text-sm font-black text-red-600 bg-red-50 border border-red-100 px-2 rounded py-0.5 select-all">
                          {cp.code}
                        </span>
                        <p className="text-gray-500 pt-1">Gets {cp.discountPct}% off (Max discount Nrs {cp.maxDiscount})</p>
                      </div>
                      <span className="text-[10px] text-gray-400 font-semibold uppercase">
                        Exp: {new Date(cp.expiresAt).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          )}

          {/* Segment: Cash Refund payout approvals */}
          {segment === "payouts" && (
            <div className="bg-white border border-gray-150 rounded-2xl p-5 shadow-sm space-y-4">
              <h4 className="font-bold text-gray-900 text-sm">Pending cancellation refund requests</h4>
              <p className="text-xs text-gray-500">
                Approving refund operations automatically credits the traveler's associated eSewa or Khalti balance with zero fee deduction.
              </p>

              {refundBookings.length === 0 ? (
                <p className="text-xs text-gray-400 italic py-4">No cancellation files awaiting payout settlements.</p>
              ) : (
                <div className="divide-y divide-gray-100 max-h-[400px] overflow-y-auto">
                  {refundBookings.map((bk) => (
                    <div key={bk.id} className="py-4 space-y-2 text-xs">
                      <div className="flex justify-between items-start">
                        <div>
                          <span className="text-[9px] text-gray-400 font-mono uppercase font-bold">Ticket: {bk.id}</span>
                          <h5 className="font-bold text-slate-900 text-sm">{bk.fullName}</h5>
                          <p className="text-gray-500">Route path: {bk.tripDetails.fromCity} ➔ {bk.tripDetails.toCity}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-[9px] text-gray-400 font-bold">Canceled seats</p>
                          <p className="font-bold text-gray-800">{bk.seatNumbers.join(", ")}</p>
                        </div>
                      </div>

                      <div className="p-3 bg-red-50/55 rounded-lg border border-red-100 flex justify-between items-center gap-3">
                        <div className="space-y-0.5">
                          <p className="text-[10px] text-gray-500">Demanded amount to pay out:</p>
                          <p className="font-extrabold text-red-656 text-sm">Nrs {bk.totalFare}</p>
                          <p className="text-[10px] text-gray-500">Refund gateway: <b className="text-slate-800">{bk.paymentMethod}</b></p>
                          <p className="text-[9px] text-red-500 block italic leading-tight">Reason: "{bk.refundReason}"</p>
                        </div>

                        <button
                          onClick={() => approveRefundPayment(bk.id)}
                          className="bg-slate-900 hover:bg-emerald-600 text-white font-bold px-4 py-2 rounded-lg transition-colors cursor-pointer flex items-center gap-1 shrink-0"
                        >
                          <Check className="h-4 w-4" /> Approve Cash Transfer
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Segment: Operator Companies (Add and Remove Bus/Taxi Operators) */}
          {segment === "companies" && (
            <div className="space-y-8 animate-in fade-in duration-200">
              
              {/* Top info heading */}
              <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl">
                <h4 className="font-bold text-gray-900 text-sm flex items-center gap-2">
                  <Building className="h-4.5 w-4.5 text-zinc-700" />
                  Operator Directory & License Desk
                </h4>
                <p className="text-xs text-gray-500 mt-1">
                  Create, list, and decommission licensed transit operators across Nepal. Removing a company revokes its authorization and suspends live schedules.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                
                {/* COLUMN 1: BUS OPERATOR COMPANIES */}
                <div className="bg-white border border-gray-150 rounded-2xl p-5 shadow-sm space-y-6">
                  <div className="flex justify-between items-center pb-2 border-b border-gray-100">
                    <div>
                      <h4 className="font-black text-gray-900 text-sm flex items-center gap-1.5">
                        <Building className="h-4 w-4 text-emerald-600" />
                        Bus Operator Companies
                      </h4>
                      <p className="text-[10px] text-gray-400 font-medium mt-0.5">Manage heavy road fleet entities</p>
                    </div>
                    <span className="text-xs bg-emerald-50 text-emerald-700 font-bold px-2 py-0.5 rounded-full border border-emerald-100">
                      {operatorList.length} Active
                    </span>
                  </div>

                  {/* Add Bus Operator Form */}
                  <form onSubmit={addBusOperator} className="bg-gray-50/70 border border-gray-100 p-4 rounded-xl space-y-3">
                    <p className="text-[10px] font-bold text-gray-400 text-slate-500 uppercase tracking-wider">Register Bus Operator</p>
                    
                    <div className="space-y-2">
                      <div>
                        <label className="text-[10px] font-bold text-gray-500 block mb-0.5">Company Name *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Sajha Yatayat"
                          value={busOpName}
                          onChange={(e) => setBusOpName(e.target.value)}
                          className="bg-white border border-gray-200 px-3 py-1.5 text-xs rounded-lg w-full font-semibold text-slate-800"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-gray-500 block mb-0.5">PAN Registration *</label>
                          <input
                            type="text"
                            required
                            placeholder="9 Digits PAN"
                            value={busOpPan}
                            onChange={(e) => setBusOpPan(e.target.value)}
                            className="bg-white border border-gray-200 px-3 py-1.5 text-xs rounded-lg w-full font-mono text-slate-800"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-gray-500 block mb-0.5">Support Email</label>
                          <input
                            type="email"
                            placeholder="support@company.com"
                            value={busOpEmail}
                            onChange={(e) => setBusOpEmail(e.target.value)}
                            className="bg-white border border-gray-200 px-3 py-1.5 text-xs rounded-lg w-full text-slate-800"
                          />
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full bg-slate-900 hover:bg-slate-950 text-white font-bold text-[10px] uppercase tracking-wider py-2 px-3 rounded-lg cursor-pointer transition-all flex items-center justify-center gap-1"
                    >
                      <Plus className="h-3.5 w-3.5" /> Save Bus Operator
                    </button>
                  </form>

                  {/* Bus Operator List */}
                  <div className="space-y-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Registered Companies</p>
                    
                    {operatorList.length === 0 ? (
                      <p className="text-xs text-gray-400 italic py-2">No registered bus operators.</p>
                    ) : (
                      <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                        {operatorList.map((op) => (
                          <div key={op.id} className="p-3 bg-white border border-gray-100 rounded-xl flex justify-between items-center shadow-xs text-xs hover:border-gray-200 transition-all">
                            <div className="space-y-0.5">
                              <h5 className="font-extrabold text-slate-900 flex items-center gap-1.5">
                                {op.companyName}
                                {op.isApproved && (
                                  <span className="text-[9px] bg-emerald-50 text-emerald-600 border border-emerald-100 px-1 py-0.2 rounded font-bold">Verified</span>
                                )}
                              </h5>
                              <p className="text-[10px] text-gray-500 font-mono">PAN: {op.panNumber}</p>
                              {op.supportEmail && (
                                <p className="text-[10px] text-gray-400 font-medium">Email: {op.supportEmail}</p>
                              )}
                            </div>

                            <button
                              onClick={() => removeBusOperator(op.id, op.companyName)}
                              className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                              title="Delete Bus Operator Company"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* COLUMN 2: TAXI OPERATOR COMPANIES */}
                <div className="bg-white border border-gray-150 rounded-2xl p-5 shadow-sm space-y-6">
                  <div className="flex justify-between items-center pb-2 border-b border-gray-100">
                    <div>
                      <h4 className="font-black text-gray-900 text-sm flex items-center gap-1.5">
                        <Car className="h-4 w-4 text-indigo-600" />
                        Taxi Operator Companies
                      </h4>
                      <p className="text-[10px] text-gray-400 font-medium mt-0.5">Manage cross-border cab services</p>
                    </div>
                    <span className="text-xs bg-indigo-50 text-indigo-700 font-bold px-2 py-0.5 rounded-full border border-indigo-100">
                      {taxiCompanyList.length} Active
                    </span>
                  </div>

                  {/* Add Taxi Operator Form */}
                  <form onSubmit={addTaxiCompany} className="bg-gray-50/70 border border-gray-100 p-4 rounded-xl space-y-3">
                    <p className="text-[10px] font-bold text-slate-550 uppercase tracking-wider">Register Taxi Company</p>
                    
                    <div className="space-y-2">
                      <div>
                        <label className="text-[10px] font-bold text-gray-500 block mb-0.5">Company Name *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Kathmandu Luxury Cabs"
                          value={taxiOpName}
                          onChange={(e) => setTaxiOpName(e.target.value)}
                          className="bg-white border border-gray-200 px-3 py-1.5 text-xs rounded-lg w-full font-semibold text-slate-800"
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div className="col-span-1">
                          <label className="text-[10px] font-bold text-gray-500 block mb-0.5">PAN *</label>
                          <input
                            type="text"
                            required
                            placeholder="PAN"
                            value={taxiOpPan}
                            onChange={(e) => setTaxiOpPan(e.target.value)}
                            className="bg-white border border-gray-200 px-3 py-1.5 text-xs rounded-lg w-full font-mono text-slate-800"
                          />
                        </div>
                        <div className="col-span-1">
                          <label className="text-[10px] font-bold text-gray-500 block mb-0.5">Phone *</label>
                          <input
                            type="text"
                            required
                            placeholder="Mobile No"
                            value={taxiOpPhone}
                            onChange={(e) => setTaxiOpPhone(e.target.value)}
                            className="bg-white border border-gray-200 px-3 py-1.5 text-xs rounded-lg w-full font-mono text-slate-800"
                          />
                        </div>
                        <div className="col-span-1">
                          <label className="text-[10px] font-bold text-gray-500 block mb-0.5">Support Email</label>
                          <input
                            type="email"
                            placeholder="info@cab.com"
                            value={taxiOpEmail}
                            onChange={(e) => setTaxiOpEmail(e.target.value)}
                            className="bg-white border border-gray-200 px-3 py-1.5 text-xs rounded-lg w-full text-slate-800"
                          />
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full bg-slate-900 hover:bg-slate-950 text-white font-bold text-[10px] uppercase tracking-wider py-2 px-3 rounded-lg cursor-pointer transition-all flex items-center justify-center gap-1"
                    >
                      <Plus className="h-3.5 w-3.5" /> Save Taxi Company
                    </button>
                  </form>

                  {/* Taxi Operator List */}
                  <div className="space-y-3">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Registered Companies</p>
                    
                    {taxiCompanyList.length === 0 ? (
                      <p className="text-xs text-gray-400 italic py-2">No registered taxi business operators.</p>
                    ) : (
                      <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                        {taxiCompanyList.map((tc) => (
                          <div key={tc.id} className="p-3 bg-white border border-gray-100 rounded-xl flex justify-between items-center shadow-xs text-xs hover:border-gray-200 transition-all">
                            <div className="space-y-0.5">
                              <h5 className="font-extrabold text-slate-900 flex items-center gap-1.5">
                                {tc.companyName}
                                {tc.isApproved && (
                                  <span className="text-[9px] bg-indigo-50 text-indigo-600 border border-indigo-100 px-1 py-0.2 rounded font-bold">Authorized</span>
                                )}
                              </h5>
                              <p className="text-[10px] text-gray-500 font-mono">PAN: {tc.panNumber} | Phone: {tc.contactPhone}</p>
                              {tc.supportEmail && (
                                <p className="text-[10px] text-gray-400 font-medium">Email: {tc.supportEmail}</p>
                              )}
                            </div>

                            <button
                              onClick={() => removeTaxiCompany(tc.id, tc.companyName)}
                              className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                              title="Delete Taxi Operator Company"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

              </div>

            </div>
          )}

        </div>

      </div>

    </div>
  );
}
