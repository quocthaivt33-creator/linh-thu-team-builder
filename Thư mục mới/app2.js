function render(){
  const tabsEl=document.getElementById("tabs");tabsEl.innerHTML="";
  team.forEach((slot,i)=>{
    const row=document.createElement("div");row.className=`r-row ${i===cur?"active":""}`;
    row.onclick=()=>{if(cur!==i){cur=i;pSearch="";render();}};
    const pBox=document.createElement("div");pBox.className="r-pet";
    const pUrl=pImg(slot.p),im=document.createElement(pUrl?"img":"div");
    if(pUrl)im.src=pUrl;else{im.className="r-ph";im.textContent=i+1;}
    pBox.appendChild(im);
    const cVal=getCost(slot),inf=document.createElement("div");inf.className="r-info";
    inf.innerHTML=`<div class="r-name">${slot.p?tr(slot.p):`Vị trí ${i+1}`}</div><div class="r-cost" style="${cVal>C?"color:#ef4444":""}">Cost: ${cVal}/${C} • ${slot.s.filter(x=>x.c).length}/${S} thẻ</div>`;
    pBox.appendChild(inf);row.appendChild(pBox);

    const skList=document.createElement("div");skList.className="r-skills";
    slot.s.forEach((sk,j)=>{
      const co=sk.c?getCardStat(sk.c,sk.l):null,box=document.createElement("div");box.className="r-slot";
      const wr=document.createElement("div");wr.className="r-wrap";
      wr.onclick=e=>{e.stopPropagation();cur=i;if(co)rmSk(j);else render();};
      wr.onmouseenter=()=>{if(co)show(sk.c,sk.l);};
      if(co){
        const cim=document.createElement("img");cim.src=cImg(co);wr.appendChild(cim);
        wr.insertAdjacentHTML("beforeend",`<span class="ctag">${co.cost}C</span><span class="num">${cNum(sk.c)}</span>`);
      }else wr.innerHTML=`<div style="height:100%;display:flex;align-items:center;justify-content:center;color:#475569;font-size:10px">Ô ${j+1}</div>`;
      box.appendChild(wr);
      if(co){
        const lv=document.createElement("select");lv.className="r-lvl";lv.onclick=e=>e.stopPropagation();
        lv.onchange=e=>{cur=i;setLv(j,e.target.value);};
        lv.innerHTML=LV.map(l=>`<option value="${l}" ${l===sk.l?"selected":""}>Cấp ${l}</option>`).join("");
        box.appendChild(lv);
      }
      skList.appendChild(box);
    });
    row.appendChild(skList);tabsEl.appendChild(row);
  });

  const sl=team[cur],info=pets[sl.p],cost=getCost(sl),url=pImg(sl.p),ws=document.getElementById("ws");ws.innerHTML="";
  const pbar=document.createElement("div");pbar.className="pbar";
  if(url){const im=document.createElement("img");im.src=url;im.style.cssText="width:42px;height:42px;border-radius:6px;background:#0f172a;border:1px solid #fbbf24;object-fit:contain";pbar.appendChild(im);}
  const pInp=document.createElement("input");pInp.type="text";pInp.placeholder="🔍 Tìm tên Pet...";pInp.value=pSearch;pInp.style.width="160px";pInp.oninput=e=>{pSearch=e.target.value;updatePetSelect();};pbar.appendChild(pInp);
  const sel=document.createElement("select");sel.className="psel";sel.id="petSelect";sel.onchange=e=>setPet(e.target.value);pbar.appendChild(sel);
  if(info){
    const copyGrps=(cats[sl.p]||[]).filter(x=>x.type==="copy").map(x=>tr(x.name)).join(", ");
    const sp=document.createElement("span");sp.style.cssText="font-size:12px;color:#94a3b8";
    sp.innerHTML=`Đang chỉnh: <b style="color:#fbbf24">Vị trí ${cur+1}</b> • Hệ: <b style="color:#fff">${tr(info["基本属性"])}</b> • Chủng: <b style="color:#fff">${tr(info["遗传"])}</b> • HP: <b>${info["种族HP"]}</b> • SP: <b>${info["种族SP"]}</b>${copyGrps?` • Nhóm: <b style="color:#38bdf8">${copyGrps}</b>`:""}`;
    pbar.appendChild(sp);
  }
  const cb=document.createElement("div");cb.className=`cbox ${cost>C?"over":""}`;cb.textContent=`Cost: ${cost}/${C}`;pbar.appendChild(cb);
  ws.appendChild(pbar);updatePetSelect();

  const main=document.createElement("div");main.className="main";
  const side=document.createElement("div");side.className="side";
  const inp=document.createElement("input");inp.type="text";inp.placeholder="🔍 Tìm tên / số thẻ...";inp.value=qTxt;inp.oninput=e=>{qTxt=e.target.value;updateGrid();};side.appendChild(inp);

  const filterItems=[["EXCL","▶ Thẻ riêng của Pet"],["GLOBAL","▶ Toàn bộ kho thẻ (#001→963)"]];
  if(!filterItems.some(x=>x[0]===fMode))fMode="EXCL";

  filterItems.forEach(([id,lb])=>{
    const b=document.createElement("button");b.className=`fbtn ${fMode===id?"active":""}`;b.textContent=lb;
    b.onclick=()=>{fMode=id;side.querySelectorAll(".fbtn").forEach(x=>x.classList.remove("active"));b.classList.add("active");updateGrid();};side.appendChild(b);
  });
  main.appendChild(side);

  const inv=document.createElement("div");inv.className="inv";
  const ig=document.createElement("div");ig.className="igrid";ig.id="cardGrid";inv.appendChild(ig);main.appendChild(inv);

  const dbar=document.createElement("div");dbar.className="dbar";dbar.id="dbar";
  dbar.innerHTML=`<div style="color:#64748b;font-size:13px;text-align:center;margin-top:40px">Bấm chọn hoặc di chuột vào một thẻ kỹ năng để xem thông số & phụ đề chi tiết tại đây</div>`;
  main.appendChild(dbar);ws.appendChild(main);

  updateGrid();if(hCard&&cards[hCard])show(hCard,hLvl);
}

function updateGrid(){
  const ig=document.getElementById("cardGrid");if(!ig)return;
  const sl=team[cur],cost=getCost(sl),eqSet=new Set(sl.s.map(x=>x.c).filter(Boolean));
  let list=fMode==="GLOBAL"?cKeys:getPetExclusive(sl.p);
  if(qTxt.trim()){const q=qTxt.toLowerCase();list=list.filter(k=>tr(cards[k].name).toLowerCase().includes(q)||k.toLowerCase().includes(q)||cNum(k).includes(q));}

  ig.innerHTML="";
  list.forEach(ck=>{
    const co=getCardStat(ck,"1"),isEq=eqSet.has(ck),dis=!isEq&&(Math.round((cost+(parseFloat(co.cost)||0))*10)/10>C);
    const it=document.createElement("div");it.className=`item ${isEq?"eq":""} ${dis?"dis":""}`;it.onclick=()=>{show(ck,"1");togSk(ck);};it.onmouseenter=()=>show(ck,"1");
    const im=document.createElement("img");im.src=cImg(co);it.appendChild(im);
    it.insertAdjacentHTML("beforeend",`<span class="ctag">${co.cost}C</span><span class="num">${cNum(ck)}</span>${isEq?`<div class="chk">✔</div>`:""}`);
    ig.appendChild(it);
  });
}

function updatePetSelect(){
  const sel=document.getElementById("petSelect");if(!sel)return;
  const sl=team[cur],q=pSearch.trim().toLowerCase(),filtered=q?pKeys.filter(k=>tr(k).toLowerCase().includes(q)||k.toLowerCase().includes(q)):pKeys;
  sel.innerHTML=`<option value="">-- Chọn Pet (${filtered.length} kết quả) --</option>`+filtered.map(k=>`<option value="${k}" ${k===sl.p?"selected":""}>${tr(k)}</option>`).join("");
}

const show=(ck,l)=>{
  if(!ck||!cards[ck])return;hCard=ck;hLvl=l;const co=getCardStat(ck,l),b=document.getElementById("dbar");if(!b)return;
  b.innerHTML=`<div class="d-head"><img src="${cImg(co)}"><div><div style="font-size:15px;font-weight:700;color:#fbbf24">${tr(co.name)}</div><div style="font-size:12px;color:#38bdf8;margin-top:4px">Số thẻ: <b>#${cNum(ck)}</b> • Phẩm: <b>${co.rarity}</b></div><div style="font-size:12px;color:#a6e3a1;margin-top:2px">Đang xem: <b>Cấp ${l}</b></div></div></div>
  <div class="d-grid"><div>Cost: <b>${co.cost}</b></div><div>Tiêu hao SP: <b>${co.sp_cost}</b></div><div>Hồi chiêu: <b>${co.cooldown} lượt</b></div><div>Ưu tiên: <b>${co.priority}</b></div><div>Loại: <b>${tr(co.cast_type)}</b></div><div>Hệ công: <b>${tr(co.attack_attr)}</b></div></div>
  <div class="d-desc">${getDesc(co,l)}</div>`;
};
const setPet=pk=>{team[cur]={p:pk,s:Array.from({length:S},()=>({c:"",l:"1"}))};hCard=null;render();};
const togSk=ck=>{const sl=team[cur],i=sl.s.findIndex(x=>x.c===ck);if(i!==-1){sl.s[i]={c:"",l:"1"};render();return;}const ei=sl.s.findIndex(x=>!x.c);if(ei===-1)return alert("Đã đủ 8 ô skill!");if(Math.round((getCost(sl)+(parseFloat(getCardStat(ck,"1").cost)||0))*10)/10>C)return alert("Vượt quá 10 Cost!");sl.s[ei]={c:ck,l:"1"};render();};
const rmSk=j=>{team[cur].s[j]={c:"",l:"1"};render();};
const setLv=(j,l)=>{team[cur].s[j].l=l;hLvl=l;render();};
const resetAll=()=>{if(confirm("Xóa đội hình?")){team=Array.from({length:P},()=>({p:"",s:Array.from({length:S},()=>({c:"",l:"1"}))}));history.replaceState({},"",location.pathname);render();}};
const share=()=>{navigator.clipboard.writeText(location.origin+location.pathname+"?t="+btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(team)))));alert("Đã copy link đội hình!");};
render();
