import { BrowserRouter, Routes, Route, Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { createContext, useContext, useEffect, useState } from 'react';
import { ShoppingCart, Search, User, LogOut, Package, LayoutDashboard, CheckSquare, Boxes, Menu, X, MessageCircle, Send } from 'lucide-react';
import { api } from './services/api';
import type { User as U, Product, Cart, Order, ApprovalRequest } from './types';

type AuthCtx = { user: U | null; token: string | null; login: (t:string,u:U)=>void; logout: ()=>void; };
const Ctx = createContext<AuthCtx>({user:null,token:null,login:()=>{},logout:()=>{}});
const useAuth = () => useContext(Ctx);
const money = (n:number)=> Number(n||0).toLocaleString('vi-VN') + 'đ';

function AuthProvider({children}:{children:React.ReactNode}){
  const [user,setUser]=useState<U|null>(()=>{const s=localStorage.getItem('user'); return s?JSON.parse(s):null});
  const [token,setToken]=useState<string|null>(localStorage.getItem('token'));
  const login=(t:string,u:U)=>{localStorage.setItem('token',t); localStorage.setItem('user',JSON.stringify(u)); setToken(t); setUser(u);};
  const logout=()=>{localStorage.removeItem('token'); localStorage.removeItem('user'); setToken(null); setUser(null); api.post('/auth/logout').catch(()=>{});};
  useEffect(()=>{ if(token && !user) api.get('/auth/me').then(r=>{setUser(r.data.data); localStorage.setItem('user',JSON.stringify(r.data.data));}).catch(()=>logout()); },[]);
  return <Ctx.Provider value={{user,token,login,logout}}>{children}</Ctx.Provider>;
}

function Shell({children}:{children:React.ReactNode}){
  const {user,logout}=useAuth();
  const [q,setQ]=useState(''); const nav=useNavigate();
  return <div>
    <header style={{background:'#102A43',color:'white',position:'sticky',top:0,zIndex:30}}>
      <div className="container-page" style={{display:'flex',alignItems:'center',gap:16,padding:'14px 20px'}}>
        <Link to="/" style={{fontWeight:800,fontSize:22,letterSpacing:.3}}>Badminton<span style={{color:'#B7E34B'}}>Shop</span></Link>
        <form onSubmit={(e)=>{e.preventDefault(); nav('/products?q='+encodeURIComponent(q));}} style={{flex:1,display:'flex',maxWidth:520}}>
          <input className="input" placeholder="Tìm vợt, giày, phụ kiện..." value={q} onChange={e=>setQ(e.target.value)} style={{borderRadius:'10px 0 0 10px',border:'none'}}/>
          <button className="btn-primary" style={{borderRadius:'0 10px 10px 0',background:'#087E8B'}}><Search size={18}/></button>
        </form>
        <nav style={{display:'flex',gap:18,alignItems:'center',marginLeft:'auto'}}>
          <Link to="/products">Sản phẩm</Link>
          <Link to="/cart" style={{display:'flex',alignItems:'center',gap:6}}><ShoppingCart size={18}/>Giỏ hàng</Link>
          {user?<>
            {(user.roles.includes('ADMIN')||user.roles.includes('EMPLOYEE')) && <Link to="/admin">Quản trị</Link>}
            <span style={{fontSize:14,opacity:.9}}><User size={16} style={{verticalAlign:'-2px'}}/> {user.name}</span>
            <button onClick={logout} className="btn-outline" style={{padding:'8px 12px'}}><LogOut size={16}/></button>
          </>:<Link to="/login" className="btn-primary" style={{background:'#B7E34B',color:'#102A43'}}>Đăng nhập</Link>}
        </nav>
      </div>
      <div style={{background:'#0d2236',borderTop:'1px solid rgba(255,255,255,.08)'}}>
        <div className="container-page" style={{display:'flex',gap:18,padding:'10px 20px',fontSize:14,color:'#d8e6f3'}}>
          <Link to="/products?category=vot-cau-long">Vợt cầu lông</Link>
          <Link to="/products?category=giay-cau-long">Giày</Link>
          <Link to="/products?category=qua-cau-long">Quả cầu</Link>
          <Link to="/products?category=ao-quan-the-thao">Áo quần</Link>
          <Link to="/products?category=phu-kien">Phụ kiện</Link>
        </div>
      </div>
    </header>
    <main style={{minHeight:'calc(100vh - 220px)'}}>{children}</main>
    <footer style={{background:'#102A43',color:'#d7e3ef',marginTop:40}}>
      <div className="container-page" style={{padding:'36px 20px',display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:24}}>
        <div><div style={{fontWeight:800,fontSize:20,color:'white'}}>Badminton<span style={{color:'#B7E34B'}}>Shop</span></div><p style={{marginTop:10,lineHeight:1.7}}>Hệ thống cửa hàng cầu lông chuyên nghiệp: vợt, giày, phụ kiện chính hãng.</p></div>
        <div><div style={{fontWeight:700,color:'white',marginBottom:10}}>Hỗ trợ</div><div>Chính sách đổi trả</div><div>Bảo hành</div><div>Hướng dẫn đặt hàng</div></div>
        <div><div style={{fontWeight:700,color:'white',marginBottom:10}}>Liên hệ</div><div>Hotline: 0900 000 000</div><div>Email: support@badmintonshop.local</div><div>TP. Hồ Chí Minh</div></div>
      </div>
    </footer>
    <ChatWidget/>
  </div>;
}

function Home(){
  const [items,setItems]=useState<Product[]>([]);
  useEffect(()=>{ api.get('/products?per_page=8&sort=newest').then(r=>setItems(r.data.data||[])).catch(()=>{}); },[]);
  return <div>
    <section style={{background:'linear-gradient(120deg,#102A43 0%,#163b5c 50%,#087E8B 100%)',color:'white'}}>
      <div className="container-page" style={{padding:'56px 20px',display:'grid',gridTemplateColumns:'1.2fr .8fr',gap:24,alignItems:'center'}}>
        <div>
          <div style={{display:'inline-block',background:'rgba(183,227,75,.18)',color:'#B7E34B',padding:'6px 12px',borderRadius:999,fontWeight:700,fontSize:13,marginBottom:14}}>PREMIUM BADMINTON STORE</div>
          <h1 style={{fontSize:44,lineHeight:1.15,margin:'0 0 14px',fontWeight:800}}>Nâng cấp trận đấu của bạn</h1>
          <p style={{fontSize:18,color:'#d8e6f3',maxWidth:560,lineHeight:1.7}}>Vợt, giày và phụ kiện chính hãng từ Yonex, Victor, Li-Ning, Mizuno. Tư vấn đúng trình độ, giao hàng nhanh.</p>
          <div style={{display:'flex',gap:12,marginTop:24}}>
            <Link to="/products" className="btn-primary" style={{background:'#B7E34B',color:'#102A43'}}>Mua sắm ngay</Link>
            <Link to="/products?category=vot-cau-long" className="btn-outline" style={{background:'transparent',color:'white',borderColor:'rgba(255,255,255,.35)'}}>Xem vợt cầu lông</Link>
          </div>
        </div>
        <div className="card" style={{padding:24,background:'rgba(255,255,255,.08)',border:'1px solid rgba(255,255,255,.15)',color:'white'}}>
          <div style={{fontWeight:700,fontSize:18,marginBottom:12}}>Ưu đãi nổi bật</div>
          <div style={{fontSize:34,fontWeight:800,color:'#B7E34B'}}>BADMINTON10</div>
          <p style={{color:'#d8e6f3'}}>Giảm 10% cho đơn từ 500.000đ (đơn hàng đầu tiên).</p>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginTop:14}}>
            {['Chính hãng 100%','Tư vấn chuyên sâu','Đổi trả hỗ trợ','Thanh toán an toàn'].map(t=><div key={t} style={{background:'rgba(255,255,255,.08)',padding:'10px 12px',borderRadius:10,fontSize:14}}>{t}</div>)}
          </div>
        </div>
      </div>
    </section>
    <section className="container-page" style={{padding:'34px 20px'}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'end',marginBottom:18}}>
        <div><div style={{color:'#087E8B',fontWeight:700,fontSize:13}}>SẢN PHẨM NỔI BẬT</div><h2 style={{margin:'6px 0 0',fontSize:30,color:'#102A43'}}>Được chọn nhiều nhất</h2></div>
        <Link to="/products" style={{color:'#087E8B',fontWeight:700}}>Xem tất cả</Link>
      </div>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(240px,1fr))',gap:18}}>
        {items.map(p=><ProductCard key={p.id} p={p}/>)}
        {items.length===0 && <div className="card" style={{padding:24}}>Đang tải sản phẩm...</div>}
      </div>
    </section>
  </div>;
}

function ProductCard({p}:{p:Product}){
  return <Link to={'/products/'+p.slug} className="card" style={{overflow:'hidden',display:'block'}}>
    <div style={{height:190,background:'linear-gradient(180deg,#f8fafc,#eef4f8)',display:'flex',alignItems:'center',justifyContent:'center',padding:16}}>
      <div style={{width:120,height:120,borderRadius:20,background:'linear-gradient(135deg,#dff3f4,#f3f8e6)',display:'flex',alignItems:'center',justifyContent:'center',color:'#087E8B',fontWeight:800,fontSize:28}}>🏸</div>
    </div>
    <div style={{padding:16}}>
      <div style={{fontSize:12,color:'#087E8B',fontWeight:700,textTransform:'uppercase'}}>{p.brand?.name||'Badminton'}</div>
      <div style={{fontWeight:700,margin:'6px 0 8px',color:'#102A43',minHeight:42}}>{p.name}</div>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
        <div style={{fontWeight:800,color:'#102A43',fontSize:18}}>{money(p.base_price)}</div>
        <span style={{fontSize:12,color:'#5f7485'}}>{p.category?.name}</span>
      </div>
    </div>
  </Link>;
}

function Products(){
  const [items,setItems]=useState<Product[]>([]); const [loading,setLoading]=useState(true);
  const params = new URLSearchParams(location.search);
  useEffect(()=>{ setLoading(true); api.get("/products?"+params.toString()).then(r=>setItems(r.data.data||[])).finally(()=>setLoading(false)); },[location.search]);
  return <div className="container-page" style={{padding:"28px 20px"}}>
    <div style={{marginBottom:18}}><div style={{color:"#087E8B",fontWeight:700,fontSize:13}}>CỬA HÀNG</div><h1 style={{margin:"6px 0 0",color:"#102A43"}}>Sản phẩm cầu lông</h1></div>
    <div className="card" style={{padding:14,marginBottom:18,display:"flex",gap:10,flexWrap:"wrap",alignItems:"center"}}>
      <span style={{fontWeight:700,color:"#486581"}}>Bộ lọc nhanh:</span>
      {["","vot-cau-long","giay-cau-long","qua-cau-long","phu-kien"].map((c,i)=>{const labels=["Tất cả","Vợt","Giày","Quả cầu","Phụ kiện"]; return <Link key={c} className="btn-outline" style={{padding:"8px 12px",background: (params.get("category")||"")===c?"#e8f6f7":"white"}} to={c?`/products?category=${c}`:"/products"}>{labels[i]}</Link>;})}
    </div>
    {loading? <div className="card" style={{padding:24}}>Đang tải...</div> :
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(240px,1fr))",gap:18}}>
      {items.map(p=><ProductCard key={p.id} p={p}/>)}
      {items.length===0 && <div className="card" style={{padding:24}}>Không tìm thấy sản phẩm phù hợp.</div>}
    </div>}
  </div>;
}

function ProductDetail(){
  const {slug=''}=useParams(); const [p,setP]=useState<Product|null>(null); const [variantId,setVariantId]=useState<number| null>(null); const [qty,setQty]=useState(1); const [msg,setMsg]=useState('');
  useEffect(()=>{ api.get(`/products/${slug}`).then(r=>{setP(r.data.data); setVariantId(r.data.data.variants?.[0]?.id||null);}); },[slug]);
  const add=async()=>{
    if(!variantId) return; await api.post('/cart/items',{variant_id:variantId, quantity:qty});
    const r = await api.get('/cart'); if(r.data.cart_token) localStorage.setItem('cart_token', r.data.cart_token);
    setMsg('Đã thêm vào giỏ hàng.');
  };
  if(!p) return <div className="container-page" style={{padding:28}}>Đang tải...</div>;
  const v = p.variants?.find(x=>x.id===variantId) || p.variants?.[0];
  return <div className="container-page" style={{padding:"28px 20px"}}>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(300px,1fr))",gap:28}}>
      <div className="card" style={{padding:24,minHeight:360,display:"flex",alignItems:"center",justifyContent:"center",background:"linear-gradient(180deg,#f8fafc,#eef4f8)"}}>
        <div style={{width:220,height:220,borderRadius:28,background:"linear-gradient(135deg,#dff3f4,#f3f8e6)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:72}}>🏸</div>
      </div>
      <div>
        <div style={{color:"#087E8B",fontWeight:700}}>{p.brand?.name} / {p.category?.name}</div>
        <h1 style={{margin:"8px 0",color:"#102A43"}}>{p.name}</h1>
        <div style={{fontSize:30,fontWeight:800,color:"#102A43",margin:"10px 0"}}>{money(v?.price ?? p.base_price)}</div>
        <p style={{lineHeight:1.8,color:"#52606d"}}>{p.description || p.short_description}</p>
        <div style={{margin:"16px 0"}}>
          <div className="label">Chọn phiên bản</div>
          <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
            {p.variants?.map(x=><button key={x.id} onClick={()=>setVariantId(x.id)} className="btn-outline" style={{borderColor: variantId===x.id?"#087E8B":"#d7dde3", background: variantId===x.id?"#e8f6f7":"white"}}>{x.name || x.sku} - {money(x.price)}</button>)}
          </div>
        </div>
        <div style={{display:"flex",gap:10,alignItems:"center",margin:"18px 0"}}>
          <div className="label" style={{margin:0}}>Số lượng</div>
          <input className="input" type="number" min={1} value={qty} onChange={e=>setQty(Number(e.target.value)||1)} style={{width:100}}/>
          <span style={{color:"#627d98",fontSize:14}}>Tồn kho: {v?.inventory?.quantity ?? 0}</span>
        </div>
        <div style={{display:"flex",gap:12}}>
          <button className="btn-primary" onClick={add}>Thêm vào giỏ hàng</button>
          <Link to="/cart" className="btn-outline">Xem giỏ hàng</Link>
        </div>
        {msg && <div style={{marginTop:12,color:"#087E8B",fontWeight:600}}>{msg}</div>}
      </div>
    </div>
  </div>;
}

function CartPage(){
  const [cart,setCart]=useState<Cart|null>(null); const nav=useNavigate();
  const load=()=>api.get("/cart").then(r=>{setCart(r.data.data); if(r.data.cart_token) localStorage.setItem("cart_token",r.data.cart_token);});
  useEffect(()=>{load();},[]);
  const upd=async(id:number,quantity:number)=>{await api.patch(`/cart/items/${id}`,{quantity}); load();};
  const del=async(id:number)=>{await api.delete(`/cart/items/${id}`); load();};
  const total=(cart?.items||[]).reduce((s,i)=>s+Number(i.unit_price)*i.quantity,0);
  return <div className="container-page" style={{padding:"28px 20px"}}>
    <h1 style={{color:"#102A43"}}>Giỏ hàng</h1>
    <div className="card" style={{padding:16,overflowX:"auto"}}>
      <table className="table"><thead><tr><th>Sản phẩm</th><th>Đơn giá</th><th>SL</th><th>Thành tiền</th><th></th></tr></thead>
      <tbody>
        {(cart?.items||[]).map(i=><tr key={i.id}><td><div style={{fontWeight:600}}>{i.variant?.product?.name}</div><div style={{fontSize:12,color:"#627d98"}}>{i.variant?.name||i.variant?.sku}</div></td><td>{money(i.unit_price)}</td>
        <td><input className="input" type="number" min={1} value={i.quantity} onChange={e=>upd(i.id,Number(e.target.value)||1)} style={{width:80}}/></td>
        <td style={{fontWeight:700}}>{money(Number(i.unit_price)*i.quantity)}</td><td><button className="btn-outline" onClick={()=>del(i.id)}>Xóa</button></td></tr>)}
        {(!cart?.items||cart.items.length===0) && <tr><td colSpan={5} style={{padding:24,color:"#627d98"}}>Giỏ hàng đang trống.</td></tr>}
      </tbody></table>
    </div>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:18,gap:16,flexWrap:"wrap"}}>
      <Link to="/products" className="btn-outline">Tiếp tục mua sắm</Link>
      <div className="card" style={{padding:18,minWidth:280}}>
        <div style={{display:"flex",justifyContent:"space-between",marginBottom:8}}><span>Tạm tính</span><b>{money(total)}</b></div>
        <button className="btn-primary" style={{width:"100%",marginTop:10}} disabled={!cart?.items?.length} onClick={()=>nav("/checkout")}>Tiến hành đặt hàng</button>
      </div>
    </div>
  </div>;
}

function Checkout(){
  const {user}=useAuth(); const nav=useNavigate();
  const [f,setF]=useState({customer_name:user?.name||"",customer_email:user?.email||"",customer_phone:user?.phone||"",line1:"",city:"TP.HCM",note:"",payment_method:"cod",coupon_code:""});
  const [msg,setMsg]=useState(""); const [err,setErr]=useState("");
  const submit=async(e:any)=>{e.preventDefault(); setErr(""); setMsg("");
    try{
      const payload={...f, shipping_address:{line1:f.line1,city:f.city}};
      const r=await api.post('/checkout',payload);
      setMsg(`Đặt hàng thành công: ${r.data.data.code}`);
      setTimeout(()=>nav(user?'/my-orders':'/'),1200);
    }catch(e:any){ setErr(e?.response?.data?.message || 'Đặt hàng thất bại.'); }
  };
  const set=(k:string,v:string)=>setF(s=>({...s,[k]:v}));
  return <div className="container-page" style={{padding:"28px 20px",maxWidth:920}}>
    <h1 style={{color:"#102A43"}}>Thanh toán</h1>
    <form onSubmit={submit} className="card" style={{padding:20,display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:14}}>
      <div><label className="label">Họ tên</label><input className="input" value={f.customer_name} onChange={e=>set('customer_name',e.target.value)} required/></div>
      <div><label className="label">Email</label><input className="input" value={f.customer_email} onChange={e=>set('customer_email',e.target.value)}/></div>
      <div><label className="label">Số điện thoại</label><input className="input" value={f.customer_phone} onChange={e=>set('customer_phone',e.target.value)} required/></div>
      <div><label className="label">Địa chỉ</label><input className="input" value={f.line1} onChange={e=>set('line1',e.target.value)} required/></div>
      <div><label className="label">Tỉnh/Thành</label><input className="input" value={f.city} onChange={e=>set('city',e.target.value)} required/></div>
      <div><label className="label">Mã giảm giá</label><input className="input" value={f.coupon_code} onChange={e=>set('coupon_code',e.target.value)} placeholder="BADMINTON10"/></div>
      <div><label className="label">Thanh toán</label><select className="input" value={f.payment_method} onChange={e=>set('payment_method',e.target.value)}><option value="cod">COD (khi nhận hàng)</option><option value="bank_transfer">Chuyển khoản</option><option value="stripe">Stripe (cấu hình key để dùng)</option></select></div>
      <div style={{gridColumn:"1/-1"}}><label className="label">Ghi chú</label><textarea className="input" value={f.note} onChange={e=>set('note',e.target.value)} rows={3}/></div>
      {err && <div style={{color:"#c0392b",gridColumn:"1/-1"}}>{err}</div>}
      {msg && <div style={{color:"#087E8B",fontWeight:700,gridColumn:"1/-1"}}>{msg}</div>}
      <div style={{gridColumn:"1/-1"}}><button className="btn-primary" type="submit">Xác nhận đặt hàng</button></div>
    </form>
  </div>;
}

function Login(){
  const {login}=useAuth(); const nav=useNavigate();
  const [loginId,setLoginId]=useState('admin@badminton.local'); const [password,setPassword]=useState('Password@123'); const [err,setErr]=useState('');
  const submit=async(e:any)=>{e.preventDefault(); setErr(''); try{ const r=await api.post('/auth/login',{login:loginId,password}); login(r.data.data.token,r.data.data.user); const roles=r.data.data.user.roles||[]; nav(roles.includes('ADMIN')||roles.includes('EMPLOYEE')?'/admin':'/'); }catch(e:any){ setErr(e?.response?.data?.message || 'Đăng nhập thất bại'); }};
  const social=(p:string)=>{ window.location.href = (import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1') + `/auth/${p}/redirect`; };
  return <div className="container-page" style={{padding:"40px 20px",maxWidth:520}}>
    <div className="card" style={{padding:28}}>
      <h1 style={{marginTop:0,color:"#102A43"}}>Đăng nhập</h1>
      <p style={{color:"#627d98"}}>Quản lý shop hoặc mua sắm nhanh hơn.</p>
      <form onSubmit={submit}>
        <div style={{marginBottom:12}}><label className="label">Email hoặc username</label><input className="input" value={loginId} onChange={e=>setLoginId(e.target.value)} /></div>
        <div style={{marginBottom:12}}><label className="label">Mật khẩu</label><input className="input" type="password" value={password} onChange={e=>setPassword(e.target.value)} /></div>
        {err && <div style={{color:"#c0392b",marginBottom:10}}>{err}</div>}
        <button className="btn-primary" style={{width:"100%"}} type="submit">Đăng nhập</button>
      </form>
      <div style={{display:"flex",gap:10,marginTop:12}}>
        <button className="btn-outline" style={{flex:1}} onClick={()=>social('google')}>Google</button>
        <button className="btn-outline" style={{flex:1}} onClick={()=>social('facebook')}>Facebook</button>
      </div>
      <div style={{marginTop:14,fontSize:14,color:"#627d98"}}>Chưa có tài khoản? <Link to="/register" style={{color:"#087E8B",fontWeight:700}}>Đăng ký</Link> · <Link to="/forgot-password" style={{color:"#087E8B"}}>Quên mật khẩu</Link></div>
      <div style={{marginTop:14,fontSize:12,color:"#7b8794",background:"#f8fafc",padding:10,borderRadius:8}}>Demo: admin@badminton.local / staff@badminton.local / customer@badminton.local (Password@123)</div>
    </div>
  </div>;
}

function Register(){
  const {login}=useAuth(); const nav=useNavigate();
  const [f,setF]=useState({name:'',email:'',phone:'',password:'',password_confirmation:''}); const [err,setErr]=useState('');
  const set=(k:string,v:string)=>setF(s=>({...s,[k]:v}));
  const submit=async(e:any)=>{e.preventDefault(); setErr(''); try{ const r=await api.post('/auth/register',f); login(r.data.data.token,r.data.data.user); nav('/'); }catch(e:any){ setErr(e?.response?.data?.message || 'Đăng ký thất bại'); }};
  return <div className="container-page" style={{padding:"40px 20px",maxWidth:560}}>
    <form onSubmit={submit} className="card" style={{padding:28}}>
      <h1 style={{marginTop:0,color:"#102A43"}}>Đăng ký</h1>
      {['name','email','phone'].map(k=><div key={k} style={{marginBottom:12}}><label className="label">{k==='name'?'Họ tên':k==='email'?'Email':'Số điện thoại'}</label><input className="input" value={(f as any)[k]} onChange={e=>set(k,e.target.value)} required={k!=='phone'}/></div>)}
      <div style={{marginBottom:12}}><label className="label">Mật khẩu</label><input className="input" type="password" value={f.password} onChange={e=>set('password',e.target.value)} required/></div>
      <div style={{marginBottom:12}}><label className="label">Xác nhận mật khẩu</label><input className="input" type="password" value={f.password_confirmation} onChange={e=>set('password_confirmation',e.target.value)} required/></div>
      {err && <div style={{color:'#c0392b',marginBottom:10}}>{err}</div>}
      <button className="btn-primary" type="submit">Tạo tài khoản</button>
    </form>
  </div>;
}

function ForgotPassword(){
  const [email,setEmail]=useState(''); const [otp,setOtp]=useState(''); const [resetToken,setResetToken]=useState(''); const [password,setPassword]=useState(''); const [password2,setPassword2]=useState(''); const [msg,setMsg]=useState(''); const [err,setErr]=useState('');
  const reqOtp=async()=>{setErr(''); setMsg(''); try{ const r=await api.post('/auth/forgot-password',{email}); setMsg(r.data.message);}catch(e:any){setErr(e?.response?.data?.message||'Lỗi');}};
  const verify=async()=>{setErr(''); try{ const r=await api.post('/auth/verify-otp',{email,otp}); setResetToken(r.data.data.reset_token); setMsg('OTP hợp lệ, hãy đặt mật khẩu mới.'); }catch(e:any){setErr(e?.response?.data?.message||'OTP không hợp lệ');}};
  const reset=async()=>{setErr(''); try{ const r=await api.post('/auth/reset-password',{email,reset_token:resetToken,password,password_confirmation:password2}); setMsg(r.data.message);}catch(e:any){setErr(e?.response?.data?.message||'Không thể đặt lại mật khẩu');}};
  return <div className="container-page" style={{padding:"40px 20px",maxWidth:560}}>
    <div className="card" style={{padding:28}}>
      <h1 style={{marginTop:0,color:"#102A43"}}>Quên mật khẩu</h1>
      <label className="label">Email</label><input className="input" value={email} onChange={e=>setEmail(e.target.value)} />
      <button className="btn-primary" style={{marginTop:10}} onClick={reqOtp}>Gửi OTP</button>
      <div style={{height:12}}/>
      <label className="label">OTP</label><input className="input" value={otp} onChange={e=>setOtp(e.target.value)} />
      <button className="btn-outline" style={{marginTop:10}} onClick={verify}>Xác minh OTP</button>
      {resetToken && <><div style={{height:12}}/><label className="label">Mật khẩu mới</label><input className="input" type="password" value={password} onChange={e=>setPassword(e.target.value)} /><label className="label" style={{marginTop:10}}>Xác nhận mật khẩu</label><input className="input" type="password" value={password2} onChange={e=>setPassword2(e.target.value)} /><button className="btn-primary" style={{marginTop:10}} onClick={reset}>Đổi mật khẩu</button></>}
      {msg && <div style={{marginTop:10,color:'#087E8B'}}>{msg}</div>}
      {err && <div style={{marginTop:10,color:'#c0392b'}}>{err}</div>}
    </div>
  </div>;
}

function AuthCallback(){
  const {login}=useAuth(); const nav=useNavigate();
  useEffect(()=>{ const token=new URLSearchParams(location.search).get('token'); if(token){ localStorage.setItem('token',token); api.get('/auth/me').then(r=>{ login(token,r.data.data); nav('/'); }).catch(()=>nav('/login?error=social_failed')); } else { nav('/login'); } },[]);
  return <div className="container-page" style={{padding:40}}>Đang xử lý đăng nhập...</div>;
}

function Guard({children,roles}:{children:React.ReactNode; roles?:string[]}){
  const {user}=useAuth();
  if(!user) return <Navigate to="/login" replace />;
  if(roles && !roles.some(r=>user.roles.includes(r as any))) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function AdminLayout({children}:{children:React.ReactNode}){
  const {user,logout}=useAuth(); const [open,setOpen]=useState(true);
  const isAdmin = user?.roles.includes('ADMIN');
  const items = [
    {to:'/admin',label:'Dashboard',icon:<LayoutDashboard size={18}/>},
    {to:'/admin/products',label:'Sản phẩm',icon:<Package size={18}/>},
    {to:'/admin/approvals',label:'Duyệt sản phẩm',icon:<CheckSquare size={18}/>},
    {to:'/admin/orders',label:'Đơn hàng',icon:<ShoppingCart size={18}/>},
    {to:'/admin/inventory',label:'Tồn kho',icon:<Boxes size={18}/>},
  ];
  return <div style={{display:'flex',minHeight:'100vh',background:'#F5F7FA'}}>
    <aside style={{width:open?250:78,background:'#102A43',color:'white',padding:'18px 14px',transition:'.2s'}}>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:20}}>
        {open && <div style={{fontWeight:800,fontSize:20}}>Badminton<span style={{color:'#B7E34B'}}>Shop</span></div>}
        <button className="btn-outline" style={{padding:8,background:'transparent',color:'white',borderColor:'rgba(255,255,255,.2)'}} onClick={()=>setOpen(o=>!o)}><Menu size={16}/></button>
      </div>
      <div style={{display:'flex',flexDirection:'column',gap:6}}>
        {items.map(it=><Link key={it.to} to={it.to} style={{display:'flex',alignItems:'center',gap:12,padding:'11px 12px',borderRadius:10,color:'#d9e7f2',background:location.pathname===it.to?'rgba(8,126,139,.35)':'transparent'}}>{it.icon}{open&&<span>{it.label}</span>}</Link>)}
      </div>
      <div style={{marginTop:24,borderTop:'1px solid rgba(255,255,255,.12)',paddingTop:14,fontSize:13,color:'#c6d7e5'}}>
        {open && <div style={{marginBottom:10}}>{user?.name}<div style={{opacity:.7}}>{isAdmin?'Admin':'Nhân viên'}</div></div>}
        <Link to="/" style={{display:'block',marginBottom:10}}>← Về cửa hàng</Link>
        <button onClick={logout} className="btn-outline" style={{padding:'8px 10px',background:'transparent',color:'white',borderColor:'rgba(255,255,255,.2)'}}>Đăng xuất</button>
      </div>
    </aside>
    <div style={{flex:1,minWidth:0}}>
      <div style={{background:'white',borderBottom:'1px solid #e7ebef',padding:'16px 22px',display:'flex',justifyContent:'space-between',alignItems:'center'}}>
        <div style={{fontWeight:700,color:'#102A43'}}>Khu vực quản trị</div>
        <div style={{fontSize:14,color:'#627d98'}}>{new Date().toLocaleDateString('vi-VN')}</div>
      </div>
      <div style={{padding:22}}>{children}</div>
    </div>
  </div>;
}

function Stat({label,value,accent}:{label:string;value:any;accent?:string}){
  return <div className="card" style={{padding:18}}>
    <div style={{color:'#627d98',fontSize:13,fontWeight:700}}>{label}</div>
    <div style={{fontSize:28,fontWeight:800,color:accent||'#102A43',marginTop:6}}>{value}</div>
  </div>;
}

function AdminDashboard(){
  const [d,setD]=useState<any>(null);
  useEffect(()=>{ api.get('/admin/dashboard/stats').then(r=>setD(r.data.data)).catch(()=>{}); },[]);
  if(!d) return <div className="card" style={{padding:20}}>Đang tải dashboard...</div>;
  const max = Math.max(1,...(d.revenueByDay||[]).map((x:any)=>Number(x.revenue)));
  return <div>
    <h1 style={{margin:'0 0 16px',color:'#102A43'}}>Dashboard</h1>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:14}}>
      <Stat label="Doanh thu" value={money(d.revenue)} accent="#087E8B"/>
      <Stat label="Tổng đơn hàng" value={d.totalOrders}/>
      <Stat label="Đơn chờ xử lý" value={d.pendingOrders} accent="#d97706"/>
      <Stat label="Sản phẩm" value={d.totalProducts}/>
      <Stat label="Sắp hết hàng" value={d.lowStock} accent="#c0392b"/>
      <Stat label="Khách hàng" value={d.totalCustomers}/>
    </div>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(320px,1fr))',gap:16,marginTop:16}}>
      <div className="card" style={{padding:18}}>
        <div style={{fontWeight:800,color:'#102A43',marginBottom:12}}>Doanh thu theo ngày</div>
        <div style={{display:'flex',alignItems:'end',gap:8,height:180}}>
          {(d.revenueByDay||[]).slice(-10).map((x:any)=><div key={x.day} style={{flex:1,textAlign:'center'}}>
            <div style={{height:Math.max(6,(Number(x.revenue)/max)*140),background:'linear-gradient(180deg,#0aa2b1,#087E8B)',borderRadius:8}}></div>
            <div style={{fontSize:10,color:'#627d98',marginTop:6}}>{String(x.day).slice(5)}</div>
          </div>)}
          {(!d.revenueByDay||d.revenueByDay.length===0) && <div style={{color:'#627d98'}}>Chưa có dữ liệu.</div>}
        </div>
      </div>
      <div className="card" style={{padding:18}}>
        <div style={{fontWeight:800,color:'#102A43',marginBottom:12}}>Sản phẩm bán chạy</div>
        {(d.topProducts||[]).map((p:any)=><div key={p.product_name} style={{display:'flex',justifyContent:'space-between',padding:'10px 0',borderBottom:'1px solid #eef2f6'}}>
          <span>{p.product_name}</span><b>{p.qty}</b>
        </div>)}
      </div>
    </div>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(320px,1fr))',gap:16,marginTop:16}}>
      <div className="card" style={{padding:18}}>
        <div style={{fontWeight:800,color:'#102A43',marginBottom:10}}>Đơn hàng gần đây</div>
        <table className="table"><thead><tr><th>Mã</th><th>Khách</th><th>Tổng</th><th>TT</th></tr></thead><tbody>
          {(d.recentOrders||[]).map((o:any)=><tr key={o.id}><td>{o.code}</td><td>{o.customer_name}</td><td>{money(o.total)}</td><td><span className="badge" style={{background:'#eef6ff',color:'#2b6cb0'}}>{o.status}</span></td></tr>)}
        </tbody></table>
      </div>
      <div className="card" style={{padding:18}}>
        <div style={{fontWeight:800,color:'#102A43',marginBottom:10}}>Yêu cầu sản phẩm chờ duyệt</div>
        {(d.pendingApprovals||[]).map((a:any)=><div key={a.id} style={{padding:'10px 0',borderBottom:'1px solid #eef2f6',display:'flex',justifyContent:'space-between',gap:10}}>
          <div><div style={{fontWeight:600}}>{a.product?.name || a.proposed_data?.name || 'Sản phẩm mới'}</div><div style={{fontSize:12,color:'#627d98'}}>{a.type} · {a.submitter?.name}</div></div>
          <span className="badge" style={{background:'#fff7e6',color:'#b7791f'}}>{a.status}</span>
        </div>)}
        {(!d.pendingApprovals||d.pendingApprovals.length===0) && <div style={{color:'#627d98'}}>Không có yêu cầu chờ duyệt.</div>}
      </div>
    </div>
  </div>;
}

function AdminProducts(){
  const {user}=useAuth(); const isAdmin=user?.roles.includes('ADMIN');
  const [items,setItems]=useState<Product[]>([]); const [form,setForm]=useState<any>({name:'',sku:'',category_id:1,brand_id:1,base_price:0,status:'active',short_description:''});
  const [msg,setMsg]=useState(''); const [err,setErr]=useState('');
  const load=()=>api.get('/admin/products?per_page=20').then(r=>setItems(r.data.data||[]));
  useEffect(()=>{load();},[]);
  const submit=async(e:any)=>{e.preventDefault(); setErr(''); setMsg('');
    try{ const payload={...form, base_price:Number(form.base_price), category_id:Number(form.category_id), brand_id:Number(form.brand_id), variants:[{sku:form.sku+'-STD', name:'Mặc định', price:Number(form.base_price), quantity:10}]};
      const r=await api.post('/admin/products',payload); setMsg(r.data.message); setForm({name:'',sku:'',category_id:1,brand_id:1,base_price:0,status:'active',short_description:''}); load();
    }catch(e:any){ setErr(e?.response?.data?.message || 'Có lỗi xảy ra'); }
  };
  const remove=async(id:number)=>{ if(!confirm('Xóa/ngừng kinh doanh sản phẩm này?')) return; const r=await api.delete(`/admin/products/${id}`); setMsg(r.data.message); load(); };
  return <div>
    <h1 style={{margin:'0 0 16px',color:'#102A43'}}>Quản lý sản phẩm</h1>
    <div className="card" style={{padding:16,marginBottom:16}}>
      <div style={{fontWeight:800,marginBottom:10}}>{isAdmin?'Thêm sản phẩm (áp dụng ngay)':'Tạo yêu cầu thêm sản phẩm (chờ Admin duyệt)'}</div>
      <form onSubmit={submit} style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:10}}>
        <input className="input" placeholder="Tên sản phẩm" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required/>
        <input className="input" placeholder="SKU" value={form.sku} onChange={e=>setForm({...form,sku:e.target.value})} required/>
        <input className="input" placeholder="Giá" type="number" value={form.base_price} onChange={e=>setForm({...form,base_price:e.target.value})} required/>
        <input className="input" placeholder="Category ID" value={form.category_id} onChange={e=>setForm({...form,category_id:e.target.value})}/>
        <input className="input" placeholder="Brand ID" value={form.brand_id} onChange={e=>setForm({...form,brand_id:e.target.value})}/>
        <input className="input" placeholder="Mô tả ngắn" value={form.short_description} onChange={e=>setForm({...form,short_description:e.target.value})}/>
        <button className="btn-primary" type="submit">{isAdmin?'Lưu sản phẩm':'Gửi yêu cầu'}</button>
      </form>
      {msg && <div style={{marginTop:10,color:'#087E8B'}}>{msg}</div>}{err && <div style={{marginTop:10,color:'#c0392b'}}>{err}</div>}
    </div>
    <div className="card" style={{padding:16,overflowX:'auto'}}>
      <table className="table"><thead><tr><th>ID</th><th>Tên</th><th>SKU</th><th>Giá</th><th>Trạng thái</th><th></th></tr></thead>
      <tbody>{items.map(p=><tr key={p.id}><td>{p.id}</td><td style={{fontWeight:600}}>{p.name}</td><td>{p.sku}</td><td>{money(p.base_price)}</td><td><span className="badge" style={{background:'#eef6ff',color:'#2b6cb0'}}>{p.status}</span></td><td><button className="btn-outline" onClick={()=>remove(p.id)}>Xóa/Ngừng bán</button></td></tr>)}</tbody></table>
    </div>
  </div>;
}

function AdminApprovals(){
  const {user}=useAuth(); const isAdmin=user?.roles.includes('ADMIN');
  const [items,setItems]=useState<ApprovalRequest[]>([]); const [msg,setMsg]=useState('');
  const load=()=>api.get('/admin/product-approvals?per_page=20').then(r=>setItems(r.data.data||[]));
  useEffect(()=>{load();},[]);
  const act=async(id:number,action:'approve'|'reject')=>{
    if(action==='reject'){ const reason=prompt('Lý do từ chối:'); if(!reason) return; await api.post(`/admin/product-approvals/${id}/reject`,{reason}); }
    else { await api.post(`/admin/product-approvals/${id}/approve`,{}); }
    setMsg('Đã xử lý yêu cầu.'); load();
  };
  return <div>
    <h1 style={{margin:'0 0 16px',color:'#102A43'}}>Duyệt yêu cầu sản phẩm</h1>
    {msg && <div style={{marginBottom:10,color:'#087E8B'}}>{msg}</div>}
    <div className="card" style={{padding:16,overflowX:'auto'}}>
      <table className="table"><thead><tr><th>ID</th><th>Loại</th><th>Sản phẩm / Đề xuất</th><th>Người gửi</th><th>Trạng thái</th><th></th></tr></thead>
      <tbody>{items.map(a=><tr key={a.id}><td>{a.id}</td><td>{a.type}</td><td><div style={{fontWeight:600}}>{a.product?.name || a.proposed_data?.name}</div><div style={{fontSize:12,color:'#627d98'}}>SKU: {a.proposed_data?.sku || a.product?.sku}</div></td><td>{a.submitter?.name}</td><td><span className="badge" style={{background:a.status==='pending'?'#fff7e6':a.status==='approved'?'#e8f8ef':'#fdeeee',color:a.status==='pending'?'#b7791f':a.status==='approved'?'#2f855a':'#c53030'}}>{a.status}</span></td>
      <td style={{display:'flex',gap:8}}>{isAdmin && a.status==='pending' && <><button className="btn-primary" style={{padding:'8px 10px'}} onClick={()=>act(a.id,'approve')}>Duyệt</button><button className="btn-outline" onClick={()=>act(a.id,'reject')}>Từ chối</button></>}</td></tr>)}
      {items.length===0 && <tr><td colSpan={6} style={{padding:20,color:'#627d98'}}>Chưa có yêu cầu.</td></tr>}</tbody></table>
    </div>
  </div>;
}

function AdminOrders(){
  const [items,setItems]=useState<Order[]>([]); const [msg,setMsg]=useState('');
  const load=()=>api.get('/admin/orders?per_page=20').then(r=>setItems(r.data.data||[]));
  useEffect(()=>{load();},[]);
  const update=async(id:number,status:string)=>{ await api.patch(`/admin/orders/${id}/status`,{status}); setMsg('Đã cập nhật trạng thái.'); load(); };
  return <div>
    <h1 style={{margin:'0 0 16px',color:'#102A43'}}>Quản lý đơn hàng</h1>{msg && <div style={{marginBottom:10,color:'#087E8B'}}>{msg}</div>}
    <div className="card" style={{padding:16,overflowX:'auto'}}>
      <table className="table"><thead><tr><th>Mã</th><th>Khách</th><th>SĐT</th><th>Tổng</th><th>Thanh toán</th><th>Trạng thái</th><th>Cập nhật</th></tr></thead>
      <tbody>{items.map(o=><tr key={o.id}><td>{o.code}</td><td>{o.customer_name}</td><td>{o.customer_phone}</td><td>{money(o.total)}</td><td>{o.payment_status}/{o.payment_method}</td><td><span className="badge" style={{background:'#eef6ff',color:'#2b6cb0'}}>{o.status}</span></td>
      <td><select className="input" value={o.status} onChange={e=>update(o.id,e.target.value)} style={{minWidth:150}}>{['pending','confirmed','processing','shipping','completed','cancelled','returned'].map(s=><option key={s} value={s}>{s}</option>)}</select></td></tr>)}</tbody></table>
    </div>
  </div>;
}

function AdminInventory(){
  const [items,setItems]=useState<any[]>([]);
  useEffect(()=>{ api.get('/admin/inventory?per_page=30').then(r=>setItems(r.data.data||[])); },[]);
  return <div>
    <h1 style={{margin:'0 0 16px',color:'#102A43'}}>Tồn kho</h1>
    <div className="card" style={{padding:16,overflowX:'auto'}}>
      <table className="table"><thead><tr><th>Biến thể</th><th>Sản phẩm</th><th>Tồn</th><th>Tối thiểu</th><th>Cảnh báo</th></tr></thead>
      <tbody>{items.map(i=><tr key={i.id}><td>{i.variant_id}</td><td>{i.variant?.product?.name || '-'}</td><td style={{fontWeight:700}}>{i.quantity}</td><td>{i.min_stock}</td><td>{i.quantity<=i.min_stock?<span className="badge" style={{background:'#fdeeee',color:'#c53030'}}>Sắp hết</span>:<span className="badge" style={{background:'#e8f8ef',color:'#2f855a'}}>Ổn</span>}</td></tr>)}</tbody></table>
    </div>
  </div>;
}

function MyOrders(){
  const {user}=useAuth(); const [items,setItems]=useState<Order[]>([]);
  useEffect(()=>{ if(user) api.get('/my/orders').then(r=>setItems(r.data.data||[])); },[user]);
  if(!user) return <Navigate to="/login" replace/>;
  return <div className="container-page" style={{padding:'28px 20px'}}>
    <h1 style={{color:'#102A43'}}>Đơn hàng của tôi</h1>
    <div className="card" style={{padding:16,overflowX:'auto'}}>
      <table className="table"><thead><tr><th>Mã</th><th>Ngày</th><th>Tổng</th><th>Thanh toán</th><th>Trạng thái</th></tr></thead>
      <tbody>{items.map(o=><tr key={o.id}><td>{o.code}</td><td>{new Date(o.created_at).toLocaleString('vi-VN')}</td><td>{money(o.total)}</td><td>{o.payment_status}</td><td>{o.status}</td></tr>)}
      {items.length===0 && <tr><td colSpan={5} style={{padding:20,color:'#627d98'}}>Bạn chưa có đơn hàng.</td></tr>}</tbody></table>
    </div>
  </div>;
}

function ChatWidget(){
  const [open,setOpen]=useState(false); const [input,setInput]=useState(''); const [loading,setLoading]=useState(false);
  const [msgs,setMsgs]=useState<{from:'user'|'bot';text:string}[]>([{from:'bot',text:'Xin chào! Mình là Badminton Assistant. Mình có thể gợi ý vợt/giày theo tầm giá, thương hiệu hoặc nhu cầu chơi.'}]);
  const send=async()=>{ if(!input.trim()) return; const text=input; setMsgs(m=>[...m,{from:'user',text}]); setInput(''); setLoading(true);
    try{ const r=await api.post('/chatbot/message',{message:text}); setMsgs(m=>[...m,{from:'bot',text:r.data.data.reply}]); }catch{ setMsgs(m=>[...m,{from:'bot',text:'Hiện không kết nối được chatbot.'}]); } finally{ setLoading(false);} };
  return <div style={{position:'fixed',right:20,bottom:20,zIndex:50}}>
    {open && <div className="card" style={{width:340,height:420,marginBottom:12,display:'flex',flexDirection:'column',overflow:'hidden'}}>
      <div style={{background:'#102A43',color:'white',padding:'12px 14px',fontWeight:700,display:'flex',justifyContent:'space-between'}}><span>Badminton Assistant</span><button onClick={()=>setOpen(false)} style={{background:'none',border:'none',color:'white',cursor:'pointer'}}><X size={16}/></button></div>
      <div style={{flex:1,padding:12,overflowY:'auto',background:'#f8fafc'}}>
        {msgs.map((m,i)=><div key={i} style={{marginBottom:10,display:'flex',justifyContent:m.from==='user'?'flex-end':'flex-start'}}><div style={{maxWidth:'85%',padding:'9px 12px',borderRadius:12,whiteSpace:'pre-wrap',background:m.from==='user'?'#087E8B':'white',color:m.from==='user'?'white':'#243b53',border:m.from==='user'?'none':'1px solid #e6ebf1',fontSize:14}}>{m.text}</div></div>)}
        {loading && <div style={{fontSize:13,color:'#627d98'}}>Đang trả lời...</div>}
      </div>
      <div style={{padding:10,borderTop:'1px solid #e6ebf1',display:'flex',gap:8}}>
        <input className="input" value={input} onChange={e=>setInput(e.target.value)} placeholder="Hỏi về vợt, giày, giá..." onKeyDown={e=>e.key==='Enter'&&send()}/>
        <button className="btn-primary" onClick={send} style={{padding:'10px 12px'}}><Send size={16}/></button>
      </div>
    </div>}
    <button onClick={()=>setOpen(o=>!o)} style={{width:56,height:56,borderRadius:999,border:'none',background:'#087E8B',color:'white',boxShadow:'0 10px 24px rgba(8,126,139,.35)',cursor:'pointer'}}><MessageCircle/></button>
  </div>;
}

function App(){
  return <AuthProvider>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Shell><Home/></Shell>} />
        <Route path="/products" element={<Shell><Products/></Shell>} />
        <Route path="/products/:slug" element={<Shell><ProductDetail/></Shell>} />
        <Route path="/cart" element={<Shell><CartPage/></Shell>} />
        <Route path="/checkout" element={<Shell><Checkout/></Shell>} />
        <Route path="/login" element={<Shell><Login/></Shell>} />
        <Route path="/register" element={<Shell><Register/></Shell>} />
        <Route path="/forgot-password" element={<Shell><ForgotPassword/></Shell>} />
        <Route path="/auth/callback" element={<AuthCallback/>} />
        <Route path="/my-orders" element={<Shell><MyOrders/></Shell>} />
        <Route path="/admin" element={<Guard roles={['ADMIN','EMPLOYEE']}><AdminLayout><AdminDashboard/></AdminLayout></Guard>} />
        <Route path="/admin/products" element={<Guard roles={['ADMIN','EMPLOYEE']}><AdminLayout><AdminProducts/></AdminLayout></Guard>} />
        <Route path="/admin/approvals" element={<Guard roles={['ADMIN','EMPLOYEE']}><AdminLayout><AdminApprovals/></AdminLayout></Guard>} />
        <Route path="/admin/orders" element={<Guard roles={['ADMIN','EMPLOYEE']}><AdminLayout><AdminOrders/></AdminLayout></Guard>} />
        <Route path="/admin/inventory" element={<Guard roles={['ADMIN','EMPLOYEE']}><AdminLayout><AdminInventory/></AdminLayout></Guard>} />
        <Route path="*" element={<Shell><div className="container-page" style={{padding:40}}>Không tìm thấy trang.</div></Shell>} />
      </Routes>
    </BrowserRouter>
  </AuthProvider>;
}
export default App;

