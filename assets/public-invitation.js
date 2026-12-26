/* KITAKANIKAH public invitation runtime.
   Only public, approved invitation data is rendered. Text is assigned with textContent.
   Audio playback always requires an explicit user gesture. */
(async()=>{
 const params=new URLSearchParams(location.search);
 const recipientName=(params.get("nama")||"").trim().slice(0,80);
 const pageName=location.pathname.split("/").filter(Boolean).pop()||"";
 if(recipientName&&["natal-fun","natal-royal","natal-wonderland"].includes(pageName.replace(/\.html$/,""))){const recipient=document.getElementById("recipient");if(recipient)recipient.textContent=pageName.startsWith("natal-wonderland")?"Untuk "+recipientName:recipientName;}
 const token=params.get("token");
 if(!token||!/^[0-9a-f-]{36}$/i.test(token))return;
 const allowedTemplates=new Set(["aqiqah-demo.html","natal-demo.html","natal-fun.html","natal-royal.html","natal-wonderland.html","service-design.html"]);
 const $=id=>document.getElementById(id);
 const put=(id,value)=>{const el=$(id);if(el&&value!=null)el.textContent=String(value);};
 const dateText=value=>{if(!value)return "";const d=new Date(value+"T00:00:00");return Number.isNaN(d.getTime())?value:new Intl.DateTimeFormat("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(d);};
 let invitation;
 try{const response=await fetch("/api/public/invitations/"+encodeURIComponent(token),{headers:{accept:"application/json"}});const body=await response.json();if(!response.ok||!body.invitation)throw Error(body.error||"Undangan belum diterbitkan.");invitation=body.invitation;}catch(e){const note=document.createElement("p");note.textContent=e.message||"Data undangan belum dapat dimuat.";note.style.cssText="position:fixed;z-index:10001;top:10px;left:10px;right:10px;padding:12px;background:#fff3cd;color:#473b16;border-radius:10px;text-align:center";document.body.append(note);return;}
 const addSenderAfter=id=>{const value=String(invitation.sender_name||"").trim(),target=$(id);if(!value||!target||document.querySelector(".kk-public-sender"))return;const line=document.createElement("p");line.className="kk-public-sender";line.textContent="Salam hangat, "+value;line.style.cssText="text-align:center;margin:18px auto 8px;font-weight:600";target.insertAdjacentElement("afterend",line);};
 const title=invitation.event_title||invitation.design_name||"Undangan Istimewa";
 const recipient=[invitation.recipient_name,invitation.family_name].filter(Boolean).join(" ")||"Nama Penerima";
 const content=invitation.invitation_text||"";
 const rawPath=location.pathname.split("/").filter(Boolean).pop()||"";const path=rawPath.endsWith(".html")?rawPath:rawPath+".html";
 if(path==="aqiqah-demo.html"){
   ["coverBabyName","heroBabyName","introBabyName","closingBabyName"].forEach(id=>put(id,title));
   put("publicRecipient",recipient);addSenderAfter("introBabyName");
   put("eventDateText",dateText(invitation.event_date));
   put("eventTimeText",invitation.event_time?(invitation.event_time.slice(0,5).replace(":",".")+" WIB – Selesai"):"Waktu menyusul");
   put("eventAddressText",invitation.venue||"");
   if(typeof dataUndangan!=="undefined"){
     if(invitation.event_date)dataUndangan.tanggal=invitation.event_date;
     if(invitation.event_time)dataUndangan.jam=invitation.event_time;
     if(invitation.event_time)dataUndangan.waktuTampil=invitation.event_time.slice(0,5).replace(":",".")+" WIB – Selesai";
     if(invitation.venue)dataUndangan.alamat=invitation.venue;
     if(invitation.venue)dataUndangan.mapsUrl="https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(invitation.venue);
     if(typeof updateCountdown==="function")updateCountdown();
   }
   const maps=$("mapsButton");
   if(maps&&invitation.venue)maps.href="https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(invitation.venue);
   const intro=$("introBabyName");if(intro&&content){const p=document.createElement("p");p.textContent=content;p.className="quote";intro.insertAdjacentElement("afterend",p);}
 }else if(path==="service-design.html"){
   const category=String(invitation.product_type||"").toLowerCase();
   const design=String(invitation.design_name||"").toLowerCase();
   const theme=category.includes("pernikahan")?"wedding":category.includes("ulang tahun")?"birthday":category.includes("idul fitri")?"fitri":category.includes("idul adha")?"adha":category.includes("tahun baru")?"newyear":"other";
   document.body.className=theme;
   try{const designUrl=new URL(invitation.design_preview_url,location.href);for(const [key,css] of [["accent","--accent"],["paper","--paper"],["ink","--ink"]]){const value=designUrl.searchParams.get(key);if(/^#[0-9a-f]{6}$/i.test(value||""))document.body.style.setProperty(css,value);}const ornament=designUrl.searchParams.get("ornament");if(ornament&&ornament.length<=12)put("kkOrnament",ornament);const fonts={classic:"Georgia,Times New Roman,serif",modern:"Arial,Helvetica,sans-serif",serif:"Palatino Linotype,Book Antiqua,serif"};const font=designUrl.searchParams.get("font");if(fonts[font])$("kkTitle").style.fontFamily=fonts[font];if(fonts[font])document.querySelector(".card").style.fontFamily=fonts[font];const setImage=(id,value)=>{const el=$(id);if(el&&/^https:\/\//i.test(value||"")){el.src=value;el.style.display="block";}};setImage("kkHero",designUrl.searchParams.get("hero"));setImage("kkLogo",designUrl.searchParams.get("logo"));const hero=$("kkHero"),logo=$("kkLogo"),orn=$("kkOrnament");const pos=["left","center","right"];const hp=designUrl.searchParams.get("heroPosition"),lp=designUrl.searchParams.get("logoPosition"),hs=designUrl.searchParams.get("heroSize"),os=designUrl.searchParams.get("ornamentStyle");if(pos.includes(hp)&&hp!=="center")hero.classList.add("pos-"+hp);if(pos.includes(lp)&&lp!=="center")logo.classList.add("pos-"+lp);if(["small","medium","large"].includes(hs))hero.classList.add("size-"+hs);if(["classic","minimal","floral","celestial"].includes(os))orn.classList.add("style-"+os);const shape=designUrl.searchParams.get("shape");const card=document.querySelector(".card");if(shape==="rounded")card.style.borderRadius="28px";else if(shape==="arch")card.style.borderRadius="240px 240px 12px 12px";else if(shape==="square")card.style.borderRadius="4px";}catch{}
   put("kkCategory",invitation.product_type||"Undangan Digital");
   put("kkTitle",title);
   put("kkSubtitle",design||"Dengan penuh kebahagiaan");
   put("kkMessage",content||"Dengan hormat, kami mengundang Anda untuk hadir dan berbagi kebahagiaan bersama kami.");
   put("kkDate",dateText(invitation.event_date)||"Tanggal acara");
   put("kkTime",invitation.event_time?(invitation.event_time.slice(0,5).replace(":","." )+" WIB"):"Waktu menyusul");
   put("kkVenue",invitation.venue||"Lokasi acara");
   put("kkRecipient","Kepada Yth. "+recipient);addSenderAfter("kkMessage");
   const ornament=theme==="wedding"?"❦":theme==="birthday"?"✿":theme==="fitri"?"☾":theme==="adha"?"✧":theme==="newyear"?"✦":"❋";
   put("kkOrnament",ornament);
   const musicButton=$("musicButton");if(musicButton)musicButton.hidden=true;
 }else if(path==="natal-demo.html"||path==="natal-fun.html"||path==="natal-royal.html"||path==="natal-wonderland.html"){
   window.kkInvitationGift={bank_name:invitation.bank_name||"",bank_account_number:invitation.bank_account_number||"",bank_owner:invitation.bank_owner||"",ewallet_name:invitation.ewallet_name||"",ewallet_number:invitation.ewallet_number||"",ewallet_owner:invitation.ewallet_owner||"",qris_image_url:invitation.qris_image_url||"",whatsapp_number:invitation.whatsapp_number||""};
   window.dispatchEvent(new CustomEvent("kk:invitation-ready",{detail:window.kkInvitationGift}));
 }
 if(path==="natal-demo.html"){
   put("recipientGreeting",recipient);put("familyGreeting",content);addSenderAfter("familyGreeting");
 }else if(path==="natal-fun.html"||path==="natal-royal.html"){
   put("recipient",recipient);addSenderAfter("message");
   const box=$("message");
   if(box&&content){const paragraphs=box.querySelectorAll("p");if(paragraphs.length>1)paragraphs[1].textContent=content;else if(paragraphs.length)paragraphs[0].textContent=content;}
 }else if(path==="natal-wonderland.html"){
   put("recipient",recipient);put("message",content||$("message")?.textContent||"");addSenderAfter("message");
 }
 const musicUrl=typeof invitation.music_url==="string"&&/^https:\/\//i.test(invitation.music_url)?invitation.music_url:null;
 if(musicUrl){const existingJingle=document.querySelector(".kk-jingle-toggle");if(existingJingle)existingJingle.hidden=true;}
 if(musicUrl){
   const templateMusic=$("musicButton");if(templateMusic)templateMusic.hidden=true;
   const box=document.createElement("aside");box.setAttribute("aria-label","Musik undangan KITAKANIKAH");
   box.style.cssText="position:fixed;z-index:10000;left:12px;right:12px;bottom:12px;max-width:440px;margin:auto;padding:10px 12px;border:1px solid #c9ad70;border-radius:14px;background:rgba(20,31,25,.96);color:#fff8e8;box-shadow:0 8px 28px #0005;font:13px Arial,sans-serif";
   const label=document.createElement("div");label.textContent="♫ "+(invitation.music_title||"Musik undangan");label.style.cssText="margin-bottom:6px;font-weight:600";
   const audio=document.createElement("audio");audio.controls=true;audio.preload="none";audio.src=musicUrl;audio.style.cssText="display:block;width:100%;height:34px";
   box.append(label,audio);document.body.append(box);
 }
})();

/* Christmas envelope opener: delegated external handler, independent of inline HTML handlers. */
document.addEventListener("click", function (event) {
  const button = event.target && event.target.closest ? event.target.closest("[data-kk-open-envelope]") : null;
  if (!button) return;
  const overlay = document.getElementById("kk-envelope-entry");
  if (!overlay || overlay.dataset.opening === "1") return;
  event.preventDefault();
  overlay.dataset.opening = "1";
  button.disabled = true;
  overlay.classList.add("opened");
  window.setTimeout(function () {
    overlay.classList.add("leaving");
    window.setTimeout(function () {
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    }, 700);
  }, 800);
}, false);
