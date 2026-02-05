
import React, { useState, useEffect, useMemo } from 'react';
import { ShoppingCart, ClipboardList, BarChart3, Plus, Minus, Trash2, CheckCircle2, ChevronRight, Download, BrainCircuit, Settings, Edit2, RotateCcw, X, Save, User, Link as LinkIcon, CloudUpload, CheckCircle, AlertCircle, HelpCircle } from 'lucide-react';
import { MenuItem, CartItem, SaleRecord, Tab } from './types';
import { INITIAL_MENU, CATEGORIES } from './constants';
import { getSalesInsights } from './geminiService';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell
} from 'recharts';

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
};

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>(Tab.SALE);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('Tất cả');
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'TRANSFER'>('CASH');
  const [customerName, setCustomerName] = useState('');
  const [aiInsight, setAiInsight] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  
  // Google Sheets Integration State
  const [sheetsUrl, setSheetsUrl] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [showTroubleshoot, setShowTroubleshoot] = useState(false);

  // Menu Management State
  const [isMenuModalOpen, setIsMenuModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [newItem, setNewItem] = useState<Partial<MenuItem>>({
    name: '',
    price: 0,
    category: 'Cà phê',
    image: 'https://picsum.photos/seed/pos/200/200'
  });

  // Load data from localStorage
  useEffect(() => {
    const savedMenu = localStorage.getItem('smart_pos_menu');
    setMenu(savedMenu ? JSON.parse(savedMenu) : INITIAL_MENU);

    const savedSales = localStorage.getItem('smart_pos_sales');
    if (savedSales) setSales(JSON.parse(savedSales));

    const savedSheetsUrl = localStorage.getItem('smart_pos_sheets_url');
    if (savedSheetsUrl) setSheetsUrl(savedSheetsUrl);
  }, []);

  const filteredMenu = useMemo(() => {
    if (selectedCategory === 'Tất cả') return menu;
    return menu.filter(item => item.category === selectedCategory);
  }, [selectedCategory, menu]);

  const addToCart = (item: MenuItem) => {
    setCart(prev => {
      const existing = prev.find(i => i.id === item.id);
      if (existing) {
        return prev.map(i => i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prev, { ...item, quantity: 1 }];
    });
  };

  const updateQuantity = (id: string, delta: number) => {
    setCart(prev => prev.map(i => {
      if (i.id === id) {
        const newQty = Math.max(1, i.quantity + delta);
        return { ...i, quantity: newQty };
      }
      return i;
    }));
  };

  const totalAmount = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  const pushToGoogleSheets = async (sale: SaleRecord | any, isTest = false) => {
    if (!sheetsUrl) {
      if (!isTest) return;
      alert("Vui lòng dán URL Web App trước!");
      return;
    }
    
    setIsSyncing(true);
    try {
      const payload = isTest ? {
        id: "TEST-SYNC",
        timestamp: new Date().toLocaleString('vi-VN'),
        customerName: "KIỂM TRA KẾT NỐI",
        items: "Dữ liệu mẫu",
        totalAmount: 0,
        paymentMethod: "TEST"
      } : {
        id: sale.id,
        timestamp: new Date(sale.timestamp).toLocaleString('vi-VN'),
        customerName: sale.customerName,
        items: sale.items.map((i: any) => `${i.name} (x${i.quantity})`).join(', '),
        totalAmount: sale.totalAmount,
        paymentMethod: sale.paymentMethod
      };

      // Sử dụng no-cors vì Apps Script không hỗ trợ CORS mặc định khi redirect
      await fetch(sheetsUrl, {
        method: 'POST',
        mode: 'no-cors',
        cache: 'no-cache',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      if (isTest) {
        alert("Yêu cầu kiểm tra đã gửi! Hãy mở Google Sheet xem có dòng 'KIỂM TRA KẾT NỐI' chưa nhé.");
      }
    } catch (error) {
      console.error('Sheet Sync Error:', error);
      alert("Lỗi kết nối! Hãy kiểm tra lại URL hoặc quyền truy cập của Script.");
    } finally {
      setIsSyncing(false);
    }
  };

  const confirmSale = async () => {
    const newSale: SaleRecord = {
      id: Math.random().toString(36).substr(2, 6).toUpperCase(),
      timestamp: new Date().toISOString(),
      items: [...cart],
      totalAmount,
      paymentMethod,
      customerName: customerName.trim() || 'Khách vãng lai'
    };
    
    const updatedSales = [newSale, ...sales];
    setSales(updatedSales);
    localStorage.setItem('smart_pos_sales', JSON.stringify(updatedSales));
    
    if (sheetsUrl) {
      pushToGoogleSheets(newSale);
    }

    setCart([]);
    setCustomerName('');
    setShowConfirmModal(false);
  };

  const saveSheetsUrl = () => {
    localStorage.setItem('smart_pos_sheets_url', sheetsUrl);
    alert('Đã lưu cấu hình Google Sheets!');
  };

  const handleGetAiInsight = async () => {
    if (sales.length === 0) return;
    setIsAnalyzing(true);
    try {
      const insight = await getSalesInsights(sales);
      setAiInsight(insight);
    } catch (error) {
      console.error("AI Insight Error:", error);
      setAiInsight("Đã xảy ra lỗi khi phân tích dữ liệu bán hàng.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Menu Actions
  const saveMenuItem = () => {
    if (!newItem.name || !newItem.price) return alert('Vui lòng nhập đủ thông tin');
    const updatedMenu = editingItem 
      ? menu.map(m => m.id === editingItem.id ? { ...editingItem, ...newItem as MenuItem } : m)
      : [...menu, { ...newItem as MenuItem, id: Math.random().toString(36).substr(2, 9) }];
    
    setMenu(updatedMenu);
    localStorage.setItem('smart_pos_menu', JSON.stringify(updatedMenu));
    setIsMenuModalOpen(false);
    setEditingItem(null);
  };

  const deleteMenuItem = (id: string) => {
    if (confirm('Xóa món này?')) {
      const updatedMenu = menu.filter(m => m.id !== id);
      setMenu(updatedMenu);
      localStorage.setItem('smart_pos_menu', JSON.stringify(updatedMenu));
    }
  };

  const chartData = useMemo(() => {
    const groups: Record<string, number> = {};
    sales.slice(0, 10).forEach(s => {
      const date = new Date(s.timestamp).toLocaleDateString('vi-VN');
      groups[date] = (groups[date] || 0) + s.totalAmount;
    });
    return Object.entries(groups).map(([name, total]) => ({ name, total })).reverse();
  }, [sales]);

  const topItemsData = useMemo(() => {
    const itemCounts: Record<string, number> = {};
    sales.forEach(s => s.items.forEach(i => itemCounts[i.name] = (itemCounts[i.name] || 0) + i.quantity));
    return Object.entries(itemCounts).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 5);
  }, [sales]);

  return (
    <div className="min-h-screen flex flex-col pb-20 md:pb-0 font-sans">
      <header className="bg-white border-b sticky top-0 z-30 px-4 py-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2">
          <div className="bg-blue-600 p-2 rounded-xl text-white shadow-lg shadow-blue-100">
            <ShoppingCart size={20} />
          </div>
          <h1 className="font-black text-xl tracking-tight text-slate-800">SMART<span className="text-blue-600">POS</span></h1>
        </div>
        
        <div className="flex items-center gap-3">
          {isSyncing && (
            <div className="flex items-center gap-2 px-3 py-1 bg-blue-50 text-blue-600 rounded-full animate-pulse">
              <CloudUpload size={14} className="animate-bounce" />
              <span className="text-[10px] font-bold">ĐANG ĐỒNG BỘ...</span>
            </div>
          )}
          {sheetsUrl && !isSyncing && (
            <div className="flex items-center gap-1 text-emerald-500 bg-emerald-50 px-2 py-1 rounded-full border border-emerald-100">
               <CheckCircle size={14} />
               <span className="text-[10px] font-bold uppercase">Cloud Connected</span>
            </div>
          )}
        </div>
      </header>

      <main className="flex-1 flex flex-col md:flex-row overflow-hidden">
        <nav className="fixed bottom-0 left-0 right-0 bg-white border-t flex justify-around md:relative md:border-t-0 md:border-r md:w-24 md:flex-col md:justify-start md:gap-8 md:pt-10 z-40 shadow-xl md:shadow-none">
          <button onClick={() => setActiveTab(Tab.SALE)} className={`flex flex-col items-center p-4 transition-all ${activeTab === Tab.SALE ? 'text-blue-600 scale-110' : 'text-slate-300'}`}>
            <ShoppingCart className="w-6 h-6 mb-1" />
            <span className="text-[9px] font-black uppercase md:hidden">Bán</span>
          </button>
          <button onClick={() => setActiveTab(Tab.HISTORY)} className={`flex flex-col items-center p-4 transition-all ${activeTab === Tab.HISTORY ? 'text-blue-600 scale-110' : 'text-slate-300'}`}>
            <ClipboardList className="w-6 h-6 mb-1" />
            <span className="text-[9px] font-black uppercase md:hidden">Lịch sử</span>
          </button>
          <button onClick={() => setActiveTab(Tab.ANALYTICS)} className={`flex flex-col items-center p-4 transition-all ${activeTab === Tab.ANALYTICS ? 'text-blue-600 scale-110' : 'text-slate-300'}`}>
            <BarChart3 className="w-6 h-6 mb-1" />
            <span className="text-[9px] font-black uppercase md:hidden">Thống kê</span>
          </button>
          <button onClick={() => setActiveTab(Tab.SETTINGS)} className={`flex flex-col items-center p-4 transition-all ${activeTab === Tab.SETTINGS ? 'text-blue-600 scale-110' : 'text-slate-300'}`}>
            <Settings className="w-6 h-6 mb-1" />
            <span className="text-[9px] font-black uppercase md:hidden">Cài đặt</span>
          </button>
        </nav>

        <div className="flex-1 overflow-y-auto p-4 md:p-8 bg-slate-50/50">
          
          {activeTab === Tab.SALE && (
            <div className="flex flex-col lg:flex-row gap-8 h-full">
              <div className="flex-1 flex flex-col gap-6">
                <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
                  {CATEGORIES.map(cat => (
                    <button key={cat} onClick={() => setSelectedCategory(cat)} className={`px-6 py-2.5 rounded-2xl whitespace-nowrap text-sm font-bold transition-all ${selectedCategory === cat ? 'bg-blue-600 text-white shadow-xl shadow-blue-200' : 'bg-white text-slate-500 border border-slate-100'}`}>
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
                  {filteredMenu.map(item => (
                    <div key={item.id} onClick={() => addToCart(item)} className="bg-white p-4 rounded-3xl border border-slate-100 shadow-sm hover:shadow-xl transition-all cursor-pointer group flex flex-col h-full active:scale-95">
                      <div className="relative overflow-hidden rounded-2xl mb-4">
                        <img src={item.image} className="w-full aspect-square object-cover transition-transform group-hover:scale-110" />
                      </div>
                      <div className="flex flex-col flex-1">
                        <h3 className="font-bold text-slate-800 leading-tight mb-2 text-sm md:text-base line-clamp-2">{item.name}</h3>
                        <p className="text-blue-600 font-black mt-auto text-lg">{formatCurrency(item.price)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:w-[400px] flex flex-col bg-white rounded-[40px] border border-slate-200 shadow-2xl overflow-hidden sticky top-0 lg:h-fit max-h-[calc(100vh-140px)]">
                <div className="p-6 border-b flex justify-between items-center bg-slate-50/30">
                  <h2 className="font-black text-slate-800 flex items-center gap-2">🛒 ĐƠN HÀNG</h2>
                  <span className="bg-blue-600 text-white text-[10px] font-black px-3 py-1.5 rounded-full">{cart.length} MÓN</span>
                </div>
                <div className="flex-1 overflow-y-auto p-6 min-h-[200px]">
                  {cart.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-slate-300 py-10">
                      <ShoppingCart size={48} className="mb-4 opacity-10" />
                      <p className="font-bold italic opacity-40">Giỏ hàng đang trống</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {cart.map(item => (
                        <div key={item.id} className="flex gap-4 bg-slate-50/50 p-3 rounded-2xl group">
                          <img src={item.image} className="w-14 h-14 rounded-xl object-cover" />
                          <div className="flex-1 min-w-0">
                            <h4 className="font-bold text-slate-800 text-sm truncate">{item.name}</h4>
                            <div className="flex items-center justify-between mt-2">
                              <div className="flex items-center gap-3 bg-white border border-slate-100 px-2 py-1 rounded-xl shadow-sm">
                                <button onClick={() => updateQuantity(item.id, -1)} className="text-blue-600 font-black">-</button>
                                <span className="text-xs font-black w-4 text-center">{item.quantity}</span>
                                <button onClick={() => updateQuantity(item.id, 1)} className="text-blue-600 font-black">+</button>
                              </div>
                              <span className="font-black text-sm text-slate-900">{formatCurrency(item.price * item.quantity)}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="p-8 bg-white border-t border-slate-100 space-y-6">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400 font-black uppercase text-[10px] tracking-widest">TỔNG THANH TOÁN</span>
                    <span className="text-3xl font-black text-blue-600">{formatCurrency(totalAmount)}</span>
                  </div>
                  <button 
                    disabled={cart.length === 0} 
                    onClick={() => setShowConfirmModal(true)} 
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-black py-5 rounded-2xl disabled:bg-slate-100 disabled:text-slate-300 transition-all shadow-xl shadow-blue-100 flex items-center justify-center gap-2 text-lg active:scale-95"
                  >
                    XÁC NHẬN <ChevronRight size={20} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === Tab.SETTINGS && (
            <div className="max-w-4xl mx-auto space-y-12 pb-20">
              {/* Google Sheets Section */}
              <section className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-xl overflow-hidden">
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-3 bg-emerald-100 text-emerald-600 rounded-2xl">
                    <LinkIcon size={24} />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight">Đồng bộ Google Sheets</h3>
                    <p className="text-slate-400 text-xs">Xuất dữ liệu tự động sang bảng tính</p>
                  </div>
                </div>
                
                <div className="space-y-6">
                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Web App URL</label>
                    <div className="flex flex-col lg:flex-row gap-3">
                      <input 
                        type="text"
                        value={sheetsUrl}
                        onChange={(e) => setSheetsUrl(e.target.value)}
                        placeholder="Dán link https://script.google.com/.../exec"
                        className="flex-1 p-4 bg-slate-50 border-2 border-slate-100 rounded-2xl outline-none focus:border-blue-500 font-medium transition-all"
                      />
                      <div className="flex gap-2">
                        <button onClick={saveSheetsUrl} className="flex-1 lg:flex-none bg-blue-600 text-white font-black px-8 py-4 rounded-2xl shadow-lg shadow-blue-100 active:scale-95">LƯU</button>
                        <button 
                          onClick={() => pushToGoogleSheets(null, true)} 
                          className="flex-1 lg:flex-none bg-slate-100 text-slate-600 font-black px-6 py-4 rounded-2xl border border-slate-200 active:scale-95"
                        >
                          TEST
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Troubleshooting Guide */}
                  <div className="bg-slate-50 rounded-[32px] p-6 border border-slate-200">
                    <button 
                      onClick={() => setShowTroubleshoot(!showTroubleshoot)}
                      className="flex items-center justify-between w-full text-left"
                    >
                      <div className="flex items-center gap-3">
                         <HelpCircle className="text-blue-500" size={20} />
                         <span className="font-black text-slate-700 text-sm uppercase">Hướng dẫn sửa lỗi "Bị Chặn"</span>
                      </div>
                      <ChevronRight className={`transition-transform ${showTroubleshoot ? 'rotate-90' : ''}`} size={20} />
                    </button>
                    
                    {showTroubleshoot && (
                      <div className="mt-6 space-y-4 animate-in fade-in slide-in-from-top-2">
                        <div className="flex gap-3">
                          <div className="bg-blue-600 text-white w-6 h-6 rounded-full flex items-center justify-center text-xs font-black shrink-0">1</div>
                          <p className="text-xs text-slate-600 leading-relaxed font-medium">
                            Khi dán code vào Apps Script xong, nhấn <b>Deploy</b> > <b>New Deployment</b>.
                          </p>
                        </div>
                        <div className="flex gap-3">
                          <div className="bg-blue-600 text-white w-6 h-6 rounded-full flex items-center justify-center text-xs font-black shrink-0">2</div>
                          <p className="text-xs text-slate-600 leading-relaxed font-medium">
                            Tại mục "Who has access", bắt buộc phải chọn <b>Anyone</b> (Bất kỳ ai).
                          </p>
                        </div>
                        <div className="flex gap-3">
                          <div className="bg-blue-600 text-white w-6 h-6 rounded-full flex items-center justify-center text-xs font-black shrink-0">3</div>
                          <p className="text-xs text-slate-600 leading-relaxed font-medium">
                            Nếu Google hiện màn hình "Ứng dụng bị chặn", hãy nhìn xuống dưới cùng bên trái tìm chữ <b>Advanced (Nâng cao)</b> > nhấp vào đó > chọn <b>Go to ... (unsafe)</b>.
                          </p>
                        </div>
                        <div className="flex gap-3">
                          <div className="bg-blue-600 text-white w-6 h-6 rounded-full flex items-center justify-center text-xs font-black shrink-0">4</div>
                          <p className="text-xs text-slate-600 leading-relaxed font-medium">
                            Cuối cùng nhấn <b>Allow (Cho phép)</b> để hoàn tất. Copy link Web App dán vào ô bên trên.
                          </p>
                        </div>
                        <div className="p-3 bg-amber-50 border border-amber-100 rounded-xl text-[10px] text-amber-700 font-bold uppercase tracking-wider">
                           Mẹo: Nên dùng Gmail cá nhân (@gmail.com) để cài đặt, tránh bị chặn bởi chính sách bảo mật của công ty.
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* Menu Management Section */}
              <section className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-xl">
                <div className="flex justify-between items-center mb-8">
                  <div className="flex items-center gap-3">
                    <div className="p-3 bg-blue-100 text-blue-600 rounded-2xl">
                      <Settings size={24} />
                    </div>
                    <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight">Quản lý Thực đơn</h3>
                  </div>
                  <button 
                    onClick={() => { setEditingItem(null); setNewItem({ name: '', price: 0, category: 'Cà phê', image: 'https://picsum.photos/seed/pos/200/200' }); setIsMenuModalOpen(true); }}
                    className="bg-blue-600 text-white font-black px-6 py-3 rounded-2xl flex items-center gap-2 shadow-lg shadow-blue-100"
                  >
                    <Plus size={18} /> MÓN MỚI
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {menu.map(item => (
                    <div key={item.id} className="bg-slate-50/50 p-4 rounded-3xl border border-slate-100 flex gap-4 items-center group hover:bg-white hover:shadow-lg transition-all">
                      <img src={item.image} className="w-16 h-16 rounded-2xl object-cover" />
                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-slate-800 truncate">{item.name}</h4>
                        <p className="text-blue-600 font-black">{formatCurrency(item.price)}</p>
                        <span className="text-[9px] bg-white border px-2 py-0.5 rounded-full font-black text-slate-400 uppercase">{item.category}</span>
                      </div>
                      <div className="flex flex-col gap-2">
                        <button onClick={() => { setEditingItem(item); setNewItem(item); setIsMenuModalOpen(true); }} className="p-2 text-slate-300 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all"><Edit2 size={16} /></button>
                        <button onClick={() => deleteMenuItem(item.id)} className="p-2 text-slate-300 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"><Trash2 size={16} /></button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {activeTab === Tab.HISTORY && (
            <div className="max-w-4xl mx-auto space-y-8 pb-20">
              <div className="flex items-center justify-between">
                <h2 className="text-3xl font-black text-slate-800 tracking-tighter">LỊCH SỬ <span className="text-blue-600">BÁN HÀNG</span></h2>
              </div>
              
              <div className="space-y-4">
                {sales.length === 0 ? (
                  <div className="bg-white py-20 rounded-[40px] border border-dashed border-slate-200 text-center text-slate-300">
                    <ClipboardList className="mx-auto mb-4 opacity-10" size={80} />
                    <p className="font-bold uppercase tracking-widest text-sm italic">Không có dữ liệu</p>
                  </div>
                ) : (
                  sales.map(sale => (
                    <div key={sale.id} className="bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 hover:shadow-xl transition-all group">
                      <div className="flex items-start gap-4">
                        <div className="w-14 h-14 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-all shadow-inner">
                           <User size={24} />
                        </div>
                        <div>
                          <div className="flex items-center gap-3 mb-1">
                            <span className="font-black text-slate-900 text-lg leading-none">{sale.customerName}</span>
                            <span className="text-[10px] text-slate-400 font-black bg-slate-50 px-2 py-1 rounded-lg border">#{sale.id}</span>
                          </div>
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tighter mb-2">{new Date(sale.timestamp).toLocaleString('vi-VN')}</p>
                          <p className="text-sm text-slate-500 font-medium italic line-clamp-1">{sale.items.map(i => `${i.name} (x${i.quantity})`).join(', ')}</p>
                        </div>
                      </div>
                      <div className="w-full sm:w-auto text-left sm:text-right flex sm:flex-col items-center sm:items-end justify-between border-t sm:border-0 pt-4 sm:pt-0 mt-2 sm:mt-0">
                        <p className="font-black text-blue-600 text-2xl tracking-tighter">{formatCurrency(sale.totalAmount)}</p>
                        <span className={`text-[9px] font-black px-3 py-1 rounded-full uppercase tracking-widest ${sale.paymentMethod === 'CASH' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                          {sale.paymentMethod === 'CASH' ? '💰 TIỀN MẶT' : '🏦 CHUYỂN KHOẢN'}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === Tab.ANALYTICS && (
            <div className="max-w-6xl mx-auto space-y-10 pb-20">
               <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                <div className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-xl">
                  <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-2">Doanh thu tổng</p>
                  <h4 className="text-4xl font-black text-blue-600 tracking-tighter">{formatCurrency(sales.reduce((sum, s) => sum + s.totalAmount, 0))}</h4>
                </div>
                <div className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-xl">
                  <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-2">Lượt bán hàng</p>
                  <h4 className="text-4xl font-black text-slate-800 tracking-tighter">{sales.length}</h4>
                </div>
                <div className="bg-blue-600 p-8 rounded-[40px] text-white shadow-2xl shadow-blue-200 flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-6">
                     <p className="text-blue-100 text-[10px] font-black uppercase tracking-widest">GEMINI INSIGHTS</p>
                     <BrainCircuit className="text-white/30" size={28} />
                  </div>
                  <button 
                    onClick={handleGetAiInsight} 
                    disabled={isAnalyzing || sales.length === 0} 
                    className="w-full bg-white/10 hover:bg-white/20 text-white font-black py-3 rounded-2xl border border-white/20 transition-all text-xs tracking-widest flex items-center justify-center gap-2"
                  >
                    {isAnalyzing ? "ĐANG PHÂN TÍCH..." : "PHÂN TÍCH VỚI AI"}
                  </button>
                </div>
              </div>

              {aiInsight && (
                <div className="bg-indigo-50 border border-indigo-100 p-8 rounded-[40px] animate-in slide-in-from-bottom-6 duration-700">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="p-2 bg-indigo-600 rounded-xl text-white">
                       <BrainCircuit size={20} />
                    </div>
                    <h3 className="font-black text-indigo-900 uppercase tracking-tight">Chiến lược kinh doanh từ AI</h3>
                  </div>
                  <p className="text-indigo-800 leading-relaxed font-medium italic text-base md:text-lg">"{aiInsight}"</p>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                <div className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-xl">
                  <h3 className="font-black text-slate-800 mb-8 uppercase text-xs tracking-widest">Biểu đồ tăng trưởng</h3>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <XAxis dataKey="name" tick={{fontSize: 9, fill: '#cbd5e1', fontWeight: 900}} axisLine={false} tickLine={false} />
                        <YAxis hide />
                        <Tooltip contentStyle={{ borderRadius: '24px', border: 'none', boxShadow: '0 20px 40px rgba(0,0,0,0.1)', fontWeight: 900 }} formatter={(v) => formatCurrency(v as number)} />
                        <Bar dataKey="total" radius={[12, 12, 0, 0]}>
                           {chartData.map((entry, index) => (
                             <Cell key={`cell-${index}`} fill={index === chartData.length - 1 ? '#2563eb' : '#f1f5f9'} />
                           ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-xl">
                  <h3 className="font-black text-slate-800 mb-8 uppercase text-xs tracking-widest">Sản phẩm ngôi sao</h3>
                  <div className="space-y-6">
                    {topItemsData.map((item, idx) => (
                      <div key={item.name} className="flex items-center gap-6">
                        <div className={`w-10 h-10 rounded-2xl flex items-center justify-center text-sm font-black shadow-inner ${idx === 0 ? 'bg-amber-100 text-amber-600' : 'bg-slate-50 text-slate-300'}`}>
                          {idx + 1}
                        </div>
                        <div className="flex-1">
                          <div className="flex justify-between items-center mb-2">
                            <span className="font-black text-slate-700 uppercase text-[11px] tracking-tight">{item.name}</span>
                            <span className="text-[10px] font-black text-blue-600 bg-blue-50 px-3 py-1 rounded-lg">{item.value} LƯỢT</span>
                          </div>
                          <div className="w-full bg-slate-50 h-3 rounded-full overflow-hidden p-0.5 border border-slate-100">
                            <div className="h-full bg-blue-600 rounded-full shadow-lg shadow-blue-200" style={{ width: `${(item.value / (topItemsData[0]?.value || 1)) * 100}%` }} />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Menu Management Modal */}
      {isMenuModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xl animate-in fade-in">
          <div className="bg-white w-full max-w-md rounded-[40px] overflow-hidden shadow-2xl border border-white/20">
            <div className="p-8 border-b flex justify-between items-center bg-slate-50/50">
              <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight">{editingItem ? '✏️ CHỈNH SỬA' : '✨ MÓN MỚI'}</h3>
              <button onClick={() => setIsMenuModalOpen(false)} className="text-slate-300 hover:text-slate-600 transition-colors"><X size={28} /></button>
            </div>
            <div className="p-10 space-y-6">
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Tên món ăn</label>
                <input type="text" value={newItem.name} onChange={e => setNewItem({...newItem, name: e.target.value})} className="w-full p-5 rounded-[24px] bg-slate-50 border-2 border-slate-50 focus:border-blue-500 focus:bg-white outline-none font-bold transition-all" />
              </div>
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Giá bán</label>
                  <input type="number" value={newItem.price} onChange={e => setNewItem({...newItem, price: Number(e.target.value)})} className="w-full p-5 rounded-[24px] bg-slate-50 border-2 border-slate-50 focus:border-blue-500 focus:bg-white outline-none font-black" />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Loại</label>
                  <select value={newItem.category} onChange={e => setNewItem({...newItem, category: e.target.value})} className="w-full p-5 rounded-[24px] bg-slate-50 border-2 border-slate-50 focus:border-blue-500 focus:bg-white outline-none font-black appearance-none">
                    {CATEGORIES.filter(c => c !== 'Tất cả').map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Ảnh (URL)</label>
                <input type="text" value={newItem.image} onChange={e => setNewItem({...newItem, image: e.target.value})} className="w-full p-5 rounded-[24px] bg-slate-50 border-2 border-slate-50 focus:border-blue-500 focus:bg-white outline-none text-xs text-slate-400" />
              </div>
            </div>
            <div className="p-8 bg-slate-50/50 flex gap-4">
              <button onClick={() => setIsMenuModalOpen(false)} className="flex-1 py-5 text-slate-400 font-black uppercase tracking-widest text-xs hover:bg-slate-100 rounded-[24px]">Huỷ</button>
              <button onClick={saveMenuItem} className="flex-1 py-5 bg-blue-600 text-white font-black uppercase tracking-widest text-xs rounded-[24px] shadow-xl shadow-blue-100 active:scale-95">Lưu lại</button>
            </div>
          </div>
        </div>
      )}

      {/* Checkout Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-2xl animate-in fade-in duration-500">
          <div className="bg-white w-full max-w-md rounded-[50px] overflow-hidden shadow-2xl animate-in zoom-in-95 duration-500 border border-white/20">
            <div className="p-10 text-center border-b bg-slate-50/30">
              <div className="w-24 h-24 bg-blue-600 rounded-[35px] flex items-center justify-center text-white mx-auto mb-8 shadow-2xl shadow-blue-200">
                <CheckCircle2 size={48} strokeWidth={2.5} />
              </div>
              <h3 className="text-3xl font-black text-slate-800 mb-2 tracking-tighter uppercase">Xác nhận thu tiền</h3>
              <p className="text-slate-400 font-bold text-sm tracking-tight uppercase opacity-60">Smart Checkout System</p>
            </div>
            
            <div className="p-10 space-y-8">
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-3">Tên Khách / Ghi chú</label>
                <div className="relative">
                  <input 
                    type="text" 
                    autoFocus
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full p-5 bg-slate-50 rounded-[24px] border-2 border-slate-100 focus:border-blue-500 focus:bg-white outline-none font-black transition-all pr-14 text-slate-800"
                    placeholder="Chị Lan, Anh Hùng..."
                  />
                  <User className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-300" size={24} />
                </div>
              </div>

              <div className="space-y-4">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Hình thức</label>
                <div className="grid grid-cols-2 gap-4">
                  <button onClick={() => setPaymentMethod('CASH')} className={`p-5 rounded-[24px] border-2 transition-all font-black text-xs uppercase tracking-widest ${paymentMethod === 'CASH' ? 'border-blue-600 bg-blue-50 text-blue-600' : 'border-slate-50 bg-slate-50 text-slate-300'}`}>Tiền mặt</button>
                  <button onClick={() => setPaymentMethod('TRANSFER')} className={`p-5 rounded-[24px] border-2 transition-all font-black text-xs uppercase tracking-widest ${paymentMethod === 'TRANSFER' ? 'border-blue-600 bg-blue-50 text-blue-600' : 'border-slate-50 bg-slate-50 text-slate-300'}`}>Chuyển khoản</button>
                </div>
              </div>

              <div className="pt-6 border-t border-slate-100 flex justify-between items-center">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">TỔNG CỘNG</span>
                <span className="text-3xl font-black text-blue-600 tracking-tighter">{formatCurrency(totalAmount)}</span>
              </div>

              <div className="flex flex-col gap-4 pt-4">
                <button 
                  onClick={confirmSale} 
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-black py-6 rounded-[30px] shadow-2xl shadow-blue-100 transition-all text-xl tracking-wide active:scale-95"
                >
                  HOÀN TẤT ĐƠN HÀNG
                </button>
                <button onClick={() => setShowConfirmModal(false)} className="w-full text-slate-300 font-black py-2 text-xs uppercase tracking-widest hover:text-slate-500 transition-colors">Quay lại</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
