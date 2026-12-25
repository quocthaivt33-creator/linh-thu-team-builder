const CDN="https://"+"d167nndrwe73cl"+".cloudfront.net/",P=5,S=8,C=10,LV=["0","1","16","33","36"];
const tr=t=>(t&&typeof INFO_VI_TRANSLATIONS!=="undefined"&&INFO_VI_TRANSLATIONS[t])?INFO_VI_TRANSLATIONS[t]:(t||"");
const D=window.DATA||{},pets=D.base_info||{},cats=D.skill_categories||{},cards=window.READER_CARD_DATA||{},cIds=window.READER_CARD_IDS||{},stats=window.READER_SKILL_STATS||{},imgs=window.READER_IMAGES||{};
const catGroups=(window.READER_CARD_CATALOGUE&&window.READER_CARD_CATALOGUE.groups)||[],petDataRaw=window.READER_PET_DATA||{};
// 1. Tự động gộp Pet mới từ CloudFront và gắn nhãn [MỚI] để dễ nhận biết
const newPetSet = new Set();
Object.keys(petDataRaw).forEach(pk => {
  if (!pets[pk]) {
    const raw = petDataRaw[pk];
    pets[pk] = raw.base_info || raw;
    if (raw.skill_categories) cats[pk] = raw.skill_categories;
    newPetSet.add(pk);
  }
});

// 2. Tự động gộp thêm thẻ kỹ năng mới từ card-catalogue-data.js (nếu có)
catGroups.forEach(g => {
  (g.cards || g.items || []).forEach(item => {
    const ck = typeof item === "string" ? item : (item.id || item.key || item.name);
    if (ck && !cards[ck] && typeof item === "object") {
      cards[ck] = item;
    }
  });
});

const getCardOrder=ck=>{const n=parseInt(cIds[ck]?.[0]||cards[ck]?.index||(cards[ck]?.icon||"").match(/\d+/)?.[0]||9999,10);return isNaN(n)?9999:n;};
const pKeys=Object.keys(pets),cKeys=Object.keys(cards).sort((a,b)=>getCardOrder(a)-getCardOrder(b));
let cur=0,fMode="EXCL",qTxt="",pSearch="",hCard=null,hLvl="1",team=Array.from({length:P},()=>({p:"",s:Array.from({length:S},()=>({c:"",l:"1"}))}));
try{const t=new URLSearchParams(location.search).get("t");if(t)team=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t),c=>c.charCodeAt(0))));}catch(e){}

const pImg=pk=>{if(!pk||!imgs.models)return"";const mk=(imgs.pets&&imgs.pets[pk])||pk,e=imgs.models[mk]||Object.values(imgs.models).find((_,i)=>Object.keys(imgs.models)[i].startsWith(pk));return e&&e.src?CDN+e.src:"";};
const cImg=c=>{if(!c)return"";const ic=c.icon||"";if(imgs.cards){const e=imgs.cards[ic]||imgs.cards[ic.toLowerCase()]||imgs.cards[ic.toUpperCase()];if(e&&e.src)return CDN+e.src;}return ic?`${CDN}assets/cards/${ic.toLowerCase()}.png`:"";};
const cNum=ck=>{const o=getCardOrder(ck);return o<9999?String(o).padStart(3,"0"):"";};
const getCardStat=(ck,l="1")=>{
  const c=cards[ck];if(!c)return{};
  const st=(c.level_values&&c.level_values[l])||(stats[c.skill]||stats[c.name]||{})[l]||{};
  const m={...c,...st};
  const realCost=m.cost!==undefined&&m.cost!==""?Math.round((parseFloat(m.cost)/2)*10)/10:0;
  const realCd=parseInt(m.cooldown||0,10)>0?parseInt(m.cooldown,10)-1:0;
  return{...m,realCost,realCd};
};
const getCost=sl=>Math.round(sl.s.reduce((a,x)=>a+(x.c&&cards[x.c]?getCardStat(x.c,x.l).realCost:0),0)*10)/10;
const getDesc=(c,l)=>{let d=tr(c.description),st=(c.level_values&&c.level_values[l])||(stats[c.skill]||stats[c.name]||{})[l];if(st)Object.keys(st).forEach(k=>{d=d.replaceAll(`[${k}]`,st[k]);});return d;};

const cardByName={};
cKeys.forEach(k=>{cardByName[k]=k;if(cards[k].name)cardByName[cards[k].name]=k;if(cards[k].skill&&!cardByName[cards[k].skill])cardByName[cards[k].skill]=k;});

function getPetExclusive(pk){
  if(!pk)return [];
  const set=new Set();
  if(cats[pk]){
    cats[pk].forEach(cat=>{
      if(cat.type!=="copy"&&Array.isArray(cat.cards)){
        cat.cards.forEach(c=>{const found=cardByName[c]||cKeys.find(k=>k.startsWith(c));if(found&&cards[found])set.add(found);});
      }
    });
  }
  cKeys.forEach(ck=>{
    const pr=cards[ck].pet_range;
    if(Array.isArray(pr)&&pr.some(r=>r.type==="pet"&&(r.text===pk||r.name===pk)))set.add(ck);
  });
  return Array.from(set).sort((a,b)=>getCardOrder(a)-getCardOrder(b));
}
