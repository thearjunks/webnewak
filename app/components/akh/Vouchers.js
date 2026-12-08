"use client";

import {useCallback,useMemo,useState} from "react";
import {AkhShell,PageHero,Steps,MoreServices,HelpStrip,Tabs,Modal,Icon,Arrow,Field,PhoneInput,Done,validMobile,formatMobile,useNotify,OFFICIAL} from "./AkhUI";

const SORTS=[["popular","Featured"],["az","A–Z"],["low","Lowest price"]];
export const minPrice=item=>Math.min(...item.regions.flatMap(r=>r.values.map(v=>v.amount)));

export function BuyView({item,onBack}){
 const notify=useNotify();
 const [regionId,setRegionId]=useState(item.regions[0].id),[valueId,setValueId]=useState(null),[qty,setQty]=useState(1),[mobile,setMobile]=useState(""),[error,setError]=useState(""),[done,setDone]=useState(false);
 const region=item.regions.find(r=>r.id===regionId),value=region.values.find(v=>v.id===valueId);
 const total=value?Math.round(value.amount*qty*1000)/1000:0;
 const submit=event=>{event.preventDefault();if(!value){setError("Choose a card value.");return;}if(!validMobile(mobile)){setError("Enter the 8-digit stc number to receive the code by SMS.");return;}setError("");setDone(true);notify("Order checked. Complete it on stc.com.kw.");};
 return <div className="akp-buy">
  {onBack&&<button type="button" className="akh-link akp-back" onClick={onBack}><Icon name="left"/>All gift cards</button>}
  <div className="akp-buy-head"><span className="akp-buy-card"><img src={item.card} alt=""/></span><div><small>{item.category}</small><h2 className="akh-modal-title">{item.title}</h2><p className="akh-muted">From KD {minPrice(item)}</p></div></div>
  {done?<Done title="Ready to checkout" actions={<><a className="akh-btn akh-btn-coral" href={`${OFFICIAL}/en/voucher`} target="_blank" rel="noopener noreferrer">Checkout on stc.com.kw<Arrow/></a><button type="button" className="akh-btn akh-btn-outline" onClick={()=>setDone(false)}>Edit order</button></>}>
   <dl className="akp-summary"><div><dt>Card</dt><dd>{item.title} · {value.label}{item.regions.length>1?` (${region.name})`:""}</dd></div><div><dt>Quantity</dt><dd>{qty}</dd></div><div><dt>Code sent to</dt><dd>{formatMobile(mobile)}</dd></div><div className="is-total"><dt>Total</dt><dd>KD {total}</dd></div></dl>
   <p className="akh-note">This preview doesn’t take payments. Your order is completed on stc’s official website.</p>
  </Done>:<form onSubmit={submit} noValidate>
   {region.description&&<p className="akp-buy-desc">{region.description}</p>}
   {item.regions.length>1&&<fieldset className="akp-fieldset"><legend>Region</legend><div className="akh-budget">{item.regions.map(r=><button key={r.id} type="button" aria-pressed={regionId===r.id} onClick={()=>{setRegionId(r.id);setValueId(null);}}>{r.name}</button>)}</div></fieldset>}
   <fieldset className="akp-fieldset"><legend>Card value</legend><div className="akp-values">{region.values.map(v=><button key={v.id} type="button" aria-pressed={valueId===v.id} onClick={()=>{setValueId(v.id);setError("");}}><strong>{v.label}</strong><small>KD {v.amount}</small></button>)}</div></fieldset>
   <fieldset className="akp-fieldset"><legend>Quantity</legend><div className="akp-qty"><button type="button" onClick={()=>setQty(Math.max(1,qty-1))} aria-label="Decrease quantity" disabled={qty<=1}>−</button><output aria-live="polite">{qty}</output><button type="button" onClick={()=>setQty(Math.min(5,qty+1))} aria-label="Increase quantity" disabled={qty>=5}>+</button></div></fieldset>
   <Field label="Send the code to" id="akp-v-mobile" hint="Your eVoucher code is shared by SMS."><PhoneInput id="akp-v-mobile" value={mobile} onChange={setMobile}/></Field>
   {error&&<p className="akh-error">{error}</p>}
   <div className="akp-buy-total"><span>Total</span><strong>KD {total||"0"}</strong></div>
   <button type="submit" className="akh-btn akh-btn-coral akh-wide">Continue<Arrow/></button>
  </form>}
 </div>;
}
function Buy({item,onClose}){return <Modal title={`Buy ${item.title}`} onClose={onClose} side><BuyView item={item}/></Modal>;}

function Store({items,tabs}){
 const [cat,setCat]=useState("All"),[query,setQuery]=useState(""),[sort,setSort]=useState("popular"),[active,setActive]=useState(null);
 const close=useCallback(()=>setActive(null),[]);
 const list=useMemo(()=>{
  const q=query.trim().toLowerCase();
  let out=items.filter(item=>(cat==="All"||item.category.toLowerCase()===cat.toLowerCase())&&(!q||item.title.toLowerCase().includes(q)));
  if(sort==="az")out=[...out].sort((a,b)=>a.title.localeCompare(b.title));
  if(sort==="low")out=[...out].sort((a,b)=>minPrice(a)-minPrice(b));
  return out;
 },[items,cat,query,sort]);
 const tabItems=tabs.map(t=>({id:t.category,label:t.title,count:t.category==="All"?items.length:items.filter(i=>i.category.toLowerCase()===t.category.toLowerCase()).length}));
 return <section className="akh-section" aria-labelledby="akp-v-title"><div className="akh-shell">
  <header className="akh-head"><div><p className="akh-eyebrow">Shop eVouchers</p><h2 id="akp-v-title">Find the perfect card</h2></div></header>
  <div className="akp-toolbar">
   <div className="akh-field akp-search"><Icon name="search"/><input type="search" aria-label="Search eVouchers" placeholder="Search brands, e.g. PlayStation" value={query} onChange={event=>setQuery(event.target.value)}/></div>
   <div className="akh-field akp-select akp-sort"><label className="akh-sr" htmlFor="akp-sort">Sort by</label><select id="akp-sort" value={sort} onChange={event=>setSort(event.target.value)}>{SORTS.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select><Icon name="chev"/></div>
  </div>
  <Tabs label="Category" items={tabItems} value={cat} onChange={setCat}/>
  <p className="akp-count" aria-live="polite">{list.length} {list.length===1?"brand":"brands"}</p>
  {list.length?<div className="akp-voucher-grid">{list.map(item=><button key={item.id} type="button" className="akp-voucher" onClick={()=>setActive(item)}>
   <span className="akp-voucher-art"><img src={item.card} alt="" loading="lazy"/></span>
   <small>{item.category}</small><strong>{item.title}</strong><em>From KD {minPrice(item)}</em><b>Buy now<Arrow/></b>
  </button>)}</div>:<div className="akh-empty"><Icon name="search"/><p>No brands match “{query}”.</p><button type="button" className="akh-btn akh-btn-outline" onClick={()=>{setQuery("");setCat("All");}}>Clear filters</button></div>}
  {active&&<Buy item={active} onClose={close}/>}
 </div></section>;
}

export default function Vouchers({nav,routes,items,tabs,banner}){
 return <AkhShell nav={nav} routes={routes}>
  <PageHero crumb="eVouchers" eyebrow="eVouchers & gift cards" title="Gift cards for gaming, streaming and shopping" lead={`Choose from ${items.length} brands. Pick a value, pay securely and get your code by SMS.`} image={banner?.mobile}>
   <div className="akh-hero-ctas"><a className="akh-btn akh-btn-coral" href="#akp-v-title">Browse cards<Arrow/></a></div>
  </PageHero>
  <Store items={items} tabs={tabs}/>
  <Steps eyebrow="How it works" title="Your code in three steps" items={[{title:"Pick a card",copy:"Choose a brand, region and value."},{title:"Pay securely",copy:"Complete checkout on stc’s website."},{title:"Get your code",copy:"Your eVoucher code is sent by SMS to your registered number."}]}/>
  <MoreServices current="vouchers"/>
  <HelpStrip/>
 </AkhShell>;
}
