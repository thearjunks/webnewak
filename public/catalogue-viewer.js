const $=id=>document.getElementById(id);
const escapeHTML=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const plain=v=>{const d=new DOMParser().parseFromString(String(v??""),"text/html");return d.body.textContent;};
let plans=[],filtered=[],page=0;
function category(p){
 const urls=p.sources.map(s=>s.url).join(" ");
 if(urls.includes("/business/"))return "Business";
 if(p.planType==="add-on")return "Add-ons";
 if(p.planType?.includes("roaming"))return "Roaming";
 if(p.planType?.startsWith("prep_"))return "Prepaid";
 if(p.planType?.startsWith("post_"))return "Postpaid";
 if(/roaming/.test(urls))return "Roaming";
 if(/home-internet|fiber|baity/i.test(urls))return "Home internet";
 if(/prepaid/.test(urls))return "Prepaid";
 if(/postpaid/.test(urls))return "Postpaid";
 return "Other";
}
function price(p){
 if(!p.price)return "See captured plan details";
 if(typeof p.price==="string")return p.price;
 if(p.price.display)return p.price.display;
 if(p.price.options?.length){const c=p.price.options[0];return `${c.currency||"KD"} ${c.basePlanPrice} plan + ${c.deviceRental} device / month · ${c.commitmentMonths} months`;}
 const amount=p.price.sellingPrice??p.price.value??"";
 return `${p.price.currency||""} ${amount} ${p.price.period||""}`.trim();
}
function render(){
 const max=Math.max(1,Math.ceil(filtered.length/24));page=Math.min(page,max-1);
 $("count").textContent=`${filtered.length} source records · Different representations of the same plan may appear separately.`;
 $("plans").innerHTML=filtered.slice(page*24,page*24+24).map(p=>{
  const validity=typeof p.validity==="object"?p.validity?.label: p.validity;
  const benefits=p.benefits.map(b=>`${b.name||b.label||""}: ${b.value??""}${b.iconInfoText?" — "+b.iconInfoText:""}`.replace(/^: /,""));
  const sources=[...new Set(p.sources.map(s=>s.url))];
  return `<article dir="${p.language==="ar"?"rtl":"ltr"}" lang="${p.language}"><div class="meta">${escapeHTML(category(p))} · ${p.language.toUpperCase()} · ${escapeHTML(p.sourceId||"No published ID")}</div><h2>${escapeHTML(p.title)}</h2><p class="price">${escapeHTML(price(p))}</p>${p.price?.discountPercentage?`<p>${escapeHTML(p.price.discountPercentage)}% discount field published; amount above is the source amount before any unverified calculation.</p>`:""}${validity?`<p>${escapeHTML(validity)}</p>`:""}${p.subtitle?`<p>${escapeHTML(plain(p.subtitle))}</p>`:""}<ul>${benefits.map(b=>`<li>${escapeHTML(plain(b))}</li>`).join("")}</ul>${p.terms?`<details><summary>Terms / الشروط</summary><div class="terms">${escapeHTML(plain(p.terms))}</div></details>`:""}${p.fullText?`<details><summary>Full card information / التفاصيل الكاملة</summary><p>${escapeHTML(p.fullText)}</p></details>`:""}<details><summary>All captured fields / جميع الحقول</summary><pre dir="ltr">${escapeHTML(JSON.stringify(p.raw,null,2))}</pre></details><div class="meta">${sources.map(url=>`<a href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(new URL(url).pathname)}</a>`).join(" · ")}</div></article>`;
 }).join("")||'<p class="empty">No matching records.</p>';
 $("page").textContent=`${page+1} / ${max}`;$("prev").disabled=page===0;$("next").disabled=page+1>=max;
}
function filter(){
 const q=$("search").value.trim().toLocaleLowerCase(),lang=$("language").value,cat=$("category").value;
 filtered=plans.filter(p=>(!lang||p.language===lang)&&(!cat||category(p)===cat)&&(!q||JSON.stringify(p).toLocaleLowerCase().includes(q)));page=0;render();
}
Promise.all([fetch("/catalogue/plans.json").then(r=>{if(!r.ok)throw Error("Catalogue unavailable");return r.json();})]).then(([data])=>{
 plans=data.plans;$("status").textContent=`${data.report.status==="partial-review-in-progress"?"Collection in progress. ":""}${data.report.sourcePagesScanned} saved pages scanned; ${data.report.pagesWithPlans} pages contain extracted plan records. Snapshot: ${new Date(data.report.generatedAt).toLocaleString()}. Source conditions are retained; availability and checkout are not confirmed.`;
 filter();
}).catch(e=>{$("status").textContent=e.message;});
["search","language","category"].forEach(id=>$(id).addEventListener("input",filter));
$("prev").onclick=()=>{page--;render();};$("next").onclick=()=>{page++;render();};
