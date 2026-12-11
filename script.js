/* Qliqora — shared behaviour: gate, soft sounds, chatbot, reveal */
(function(){
  "use strict";

  /* ---------- soft sounds (WebAudio, generated — no files) ---------- */
  var actx = null;
  function ctx(){
    if(!actx){ try{ actx = new (window.AudioContext||window.webkitAudioContext)(); }catch(e){ actx = null; } }
    if(actx && actx.state === "suspended"){ actx.resume(); }
    return actx;
  }
  function tone(freq, t0, dur, vol, type){
    var c = ctx(); if(!c) return;
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || "sine"; o.frequency.value = freq;
    var start = c.currentTime + t0;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g); g.connect(c.destination);
    o.start(start); o.stop(start + dur + 0.05);
  }
  /* noise burst through a sweeping filter — the base of the slide sound */
  function noiseBurst(dur, fFrom, fTo, vol, type){
    var c = ctx(); if(!c) return;
    var t = c.currentTime;
    var len = Math.max(1, (c.sampleRate * dur) | 0);
    var buf = c.createBuffer(1, len, c.sampleRate);
    var d = buf.getChannelData(0);
    for(var i = 0; i < len; i++){ d[i] = (Math.random() * 2 - 1) * (1 - i / len); }
    var src = c.createBufferSource(); src.buffer = buf;
    var flt = c.createBiquadFilter(); flt.type = type || "bandpass"; flt.Q.value = 1.1;
    flt.frequency.setValueAtTime(fFrom, t);
    flt.frequency.exponentialRampToValueAtTime(Math.max(fTo, 1), t + dur);
    var g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(c.destination);
    src.start(t); src.stop(t + dur + 0.05);
  }
  /* Sound split (Rafay, 2026-12-11): buttons get a proper soft button
     click, slides get a proper smooth slide sound. No thak-thak. */
  function btnClick(){
    try{
      var c = ctx(); if(!c) return;
      var t = c.currentTime;
      /* soft premium tap: quick gentle pitch rise, no noise */
      var o = c.createOscillator(), g = c.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(740, t);
      o.frequency.exponentialRampToValueAtTime(1180, t + 0.055);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.045, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      o.connect(g); g.connect(c.destination);
      o.start(t); o.stop(t + 0.16);
    }catch(e){}
  }
  function slideNoise(dur, fFrom, fTo, vol){
    var c = ctx(); if(!c) return;
    var t = c.currentTime;
    var len = Math.max(1, (c.sampleRate * dur) | 0);
    var buf = c.createBuffer(1, len, c.sampleRate);
    var d = buf.getChannelData(0);
    for(var i = 0; i < len; i++){ d[i] = Math.random() * 2 - 1; }
    var src = c.createBufferSource(); src.buffer = buf;
    var flt = c.createBiquadFilter(); flt.type = "bandpass"; flt.Q.value = 0.8;
    flt.frequency.setValueAtTime(fFrom, t);
    flt.frequency.exponentialRampToValueAtTime(fTo, t + dur * 0.55);
    flt.frequency.exponentialRampToValueAtTime(fFrom * 1.4, t + dur);
    var g = c.createGain();
    /* slow attack + slow release = smooth slide, never a thak */
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(c.destination);
    src.start(t); src.stop(t + dur + 0.05);
  }
  function whoosh(){ try{ slideNoise(0.6, 320, 1250, 0.04); }catch(e){} }
  function slideSnd(){ try{ slideNoise(0.5, 380, 1150, 0.034); }catch(e){} }

  /* slideshow whoosh stays silent until the visitor has touched the page
     (browser autoplay rules + no surprise sound on load) */
  var interacted = false;
  document.addEventListener("pointerdown", function(){ interacted = true; }, {once:true});
  document.addEventListener("keydown", function(){ interacted = true; }, {once:true});

  document.addEventListener("click", function(e){
    if(e.target.closest("#enterBtn, .slider-arrow, .slider-dot")) return; /* those play their own sounds */
    var t = e.target.closest("button, .btn, .chip, .back-btn, .contact-card, .tabbar a");
    if(t) btnClick();
  });

  /* ---------- entrance gate (home only) ----------
     Tap the mask button: the little Raziel figure pops out, shoots a web to
     the top of the screen, and the web pulls the whole gate up into home.
     Every step is best-effort — any failure falls back to a plain fade. */
  var gate = document.getElementById("gate");
  if(gate){
    var entered = false;
    try{ entered = sessionStorage.getItem("q_entered") === "1"; }catch(e){}
    if(entered){ gate.style.display = "none"; }
    else{
      document.body.style.overflow = "hidden";
      var finishGate = function(){
        if(gate.style.display === "none") return;
        gate.style.display = "none";
        document.body.style.overflow = "";
      };
      var plainDismiss = function(){
        if(gate.style.display === "none") return;
        gate.classList.add("gone");
        document.body.style.overflow = "";
        setTimeout(finishGate, 700);
      };
      var enterSite = function(){
        if(gate.classList.contains("gone") || gate.classList.contains("pulled")) return;
        try{ sessionStorage.setItem("q_entered", "1"); }catch(e){}
        var reduce = false;
        try{ reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; }catch(e){}
        if(reduce){ plainDismiss(); return; }
        try{
          btnClick();                                /* figure jumps out */
          gate.classList.add("fig-out");
          setTimeout(function(){                     /* web shoots up */
            btnClick();
            gate.classList.add("web-out");
          }, 240);
          setTimeout(function(){                     /* web pulls the gate up */
            whoosh();
            gate.classList.add("pulled");
          }, 560);
          setTimeout(finishGate, 1500);
        }catch(e){ plainDismiss(); }
        setTimeout(finishGate, 2400);                /* hard failsafe — nobody stays stuck */
      };
      var enterBtn = document.getElementById("enterBtn");
      if(enterBtn){
        enterBtn.addEventListener("click", enterSite);
        window.__qGateReady = true; /* tells the inline safety net to stand down */
      }
    }
  }

  /* ---------- back buttons ---------- */
  document.querySelectorAll("[data-back]").forEach(function(el){
    el.addEventListener("click", function(e){
      if(document.referrer && document.referrer.indexOf(location.host) !== -1 && history.length > 1){
        e.preventDefault(); history.back();
      }
    });
  });

  /* ---------- reveal on scroll ---------- */
  var io = ("IntersectionObserver" in window) ? new IntersectionObserver(function(entries){
    entries.forEach(function(en){ if(en.isIntersecting){ en.target.classList.add("in"); io.unobserve(en.target); } });
  }, {threshold: 0.12}) : null;
  document.querySelectorAll(".rv").forEach(function(el){ if(io){ io.observe(el); } else { el.classList.add("in"); } });

  /* ---------- chatbot ---------- */
  var panel = document.getElementById("chatPanel");
  var body  = document.getElementById("chatBody");
  var input = document.getElementById("chatText");
  var WA = "https://wa.me/923100113736?text=" + encodeURIComponent("Assalam-o-Alaikum, I want a free demo website for my business.");
  var greeted = false;

  function addMsg(html, who){
    var d = document.createElement("div");
    d.className = "msg " + who; d.innerHTML = html;
    body.appendChild(d); body.scrollTop = body.scrollHeight;
    return d;
  }
  function botSay(html){ addMsg(html, "bot"); }

  var DEMO_PAGE = "<a href='demo.html'>Make Your Demo page</a>";
  /* Off-script ready: score-based matching — every keyword that hits adds
     points (phrases weigh more), the best-scoring rule answers. Short
     keywords match on word boundaries so "hi" never fires inside "this". */
  var RULES = [
    { k:["hosting","host","server","online rahegi","website kahan"],
      a:"Hosting stays in <b>your own name</b>, so the website is truly yours — we set everything up for you and hand it over. The package price covers building the website; domain and hosting charges are separate and paid by you directly, no hidden charges from our side." },
    { k:["domain","domain name","website ka naam",".com","address milega"],
      a:"Your domain (like yourbusiness.com) is registered in <b>your name</b> — we help you pick and connect it. Domain charges are separate from the package price and paid directly to the registrar." },
    { k:["revision","revisions","change karna","changes","tabdeeli","pasand na aaye","pasand nahi","redesign demo"],
      a:"Every demo includes <b>up to two revisions</b>. If the first demo does not feel right, tell us exactly what to change and we revise it once more. If it still is not for you, you pay nothing. What we do not do is rebuild endlessly — the limit is clear before we start." },
    { k:["advance","payment","pay","paisay","paise","bank transfer","easypaisa","jazzcash","card se","wallet","cod","cash on delivery"],
      a:"Payment is simple: the demo is free, then <b>50% advance</b> only after you approve the demo, and the rest when your website goes live. For store customers, checkout can take Cash on Delivery, card or mobile wallet — online card payments connect through your own payment account, which we set up for you. <a href='" + WA + "' target='_blank' rel='noopener'>Ask on WhatsApp</a> for payment details." },
    { k:["how long","kitne din","kitna time","delivery","kab milega","kab tak","days","weeks","time lagega","duration","jaldi","urgent","fast","asap"],
      a:"The free demo usually reaches you <b>within a few days</b>. After the advance, a one-page website takes a few days and bigger stores usually go live within one to two weeks, depending on pages and products. In a hurry? Tell us on WhatsApp and we will give you an honest date." },
    { k:["demo process","how does demo","demo kaise","demo banega","free demo","demo chahiye","sample","try karna"],
      a:"Your first demo is <b>free</b>. Answer a few easy questions on the " + DEMO_PAGE + " — business type, colours, style — and at the end leave your email and WhatsApp number so we can send it to you. You see your own business as a website, then decide. Nothing to lose." },
    { k:["premium price","premium kitna","business website price","salon website price","clinic website price"],
      a:"The <b>Premium Business Website is PKR 15,000</b>, with a limited-time offer of <b>PKR 10,000</b> — separate pages, booking system, floating chat assistant and WhatsApp button on every page. Start with a free demo on the " + DEMO_PAGE + "." },
    { k:["store price","online store price","shop price","ecommerce price","dukan ki website kitna"],
      a:"The <b>Online Store is PKR 15,000</b> — full product catalogue, cart, and an Order Now checkout with Cash on Delivery, card or mobile wallet. Start with a free demo on the " + DEMO_PAGE + "." },
    { k:["one page price","one-page price","single page","choti website","sasti website","sab se sasta"],
      a:"The <b>One-Page Website is PKR 10,000</b> — services, gallery, prices and a WhatsApp order button on one clean, fast page. The Daily Crumb build on our Work page is exactly this package." },
    { k:["discount","offer","sale","kam kar do","kam ho sakta","expiry","offer kab tak","limited"],
      a:"Right now the Premium Business Website is <b>PKR 10,000 instead of PKR 15,000</b> as a limited-time offer, booked with a PKR 5,000 advance after your free demo. Offers can end, so confirm the current price on WhatsApp before you book." },
    { k:["price","prices","cost","rate","charge","charges","package","packages","pkr","kitna","kitne","fees","budget"],
      a:"Our prices are simple. <b>Premium Business Website — PKR 15,000</b> (limited-time offer: PKR 10,000). <b>Online Store — PKR 15,000.</b> <b>One-Page Website — PKR 10,000.</b> <b>Care Package — PKR 5,000/month.</b> Full details are on the Packages page, and the demo is free first." },
    { k:["maintenance","care package","update kaun","updates","monthly","mahina","dekh bhaal","support"],
      a:"The <b>Care Package is PKR 5,000/month</b> — content and price updates done for you, small design changes, regular backups and priority WhatsApp support. Cancel any time, no lock-in." },
    { k:["booking","appointment","appointments","slot","reserve","table book"],
      a:"Yes — booking is built in. Salons, clinics and restaurants get an online booking or appointment system, so customers pick a slot themselves instead of waiting for a DM reply. See the salon and clinic demo builds on the Work page." },
    { k:["online store","ecommerce","e-commerce","sell online","orders","order system","cart","products bechna","dukan"],
      a:"Our <b>Online Store</b> package (PKR 15,000) gives you products with photos and prices, a cart, and an Order Now checkout — Cash on Delivery, card or mobile wallet. Orders come in day and night, without flooding your DMs." },
    { k:["salon","beauty","parlour","parlor","makeup","hair"],
      a:"For salons we build service and package pages with online booking and slot selection — like the GLOW·STUDIO demo build on our Work page. Your customers book themselves; you just check the list. Start free on the " + DEMO_PAGE + "." },
    { k:["clinic","medical","doctor","dental","dentist","hospital","patient"],
      a:"For clinics we build doctor and treatment pages with appointment booking — like the VITA·CLINIC demo build on our Work page. Patients book a time instead of calling and waiting." },
    { k:["law","lawyer","advocate","legal","chamber","wakeel","vakil"],
      a:"For law firms we build practice-area and chamber profile pages with consultation booking — like the VERITAS·LAW demo build on our Work page. It looks serious, because your clients are serious." },
    { k:["restaurant","cafe","food","menu","khana","bakery","pizza","burger"],
      a:"For restaurants and cafes we build a menu customers can actually read, with ordering and confirmation in a few taps — like the SPICE·ROUTE and Ember n' Grill demo builds on our Work page. No more blurry menu photos in DMs." },
    { k:["location","kahan","city","country","pakistan","lahore","karachi","islamabad","office kahan","based"],
      a:"We are based in <b>Pakistan</b> and work online, so your city does not matter — everything happens over WhatsApp and your demo opens on your phone. We build for businesses in Pakistan and abroad." },
    { k:["urdu","english","language","zuban","baat kar sakte"],
      a:"Both work — <b>Urdu or English</b>, jo aap ko asaan lage. Your website can also be in the language your customers speak; tell us in the demo questions or on WhatsApp." },
    { k:["raziel","founder","owner","who made","kaun hai","team","studio kaun"],
      a:"Qliqora is run by <b>Raziel</b>, its founder. Every website is planned, designed and checked personally by him before it goes live — one studio, one standard. There is a section about him on the home page." },
    { k:["trust","real clients","clients hain","testimonial","reviews","proof","bharosa","scam","fraud","genuine"],
      a:"Fair question. The websites on our Work page are <b>demo builds</b>, labelled as demos — we do not fake client names or testimonials. Judge the work itself: open any build, tap through it like a customer. And your own demo is free, so you risk nothing before paying." },
    { k:["portfolio","work","projects","examples","dikhayo","dikhao","previous","samples","websites banayi"],
      a:"We have built live demo websites for a home store, an electronics shop, restaurants, a clinic, a law firm, a salon and a bakery. See them all on the <b>Work</b> page — every one opens live, nothing is just a screenshot." },
    { k:["refund","guarantee","money back","wapas","sales guarantee","result guarantee"],
      a:"Honest answer: we do not promise sales numbers nobody can control. What we do promise is this — your demo is free, you pay 50% advance only after approving it, and the rest only when your website goes live. You never pay for something you have not seen." },
    { k:["already have a website","old website","existing website","purani website","website hai pehle se","redesign","improve my website"],
      a:"Already have a website? We can rebuild it properly — faster, mobile-first, and built to take orders or bookings instead of just sitting there. Tell us your current link on WhatsApp and we will show you a free demo of the new version first." },
    { k:["seo","google","search mein","rank","ranking","google par aana"],
      a:"Every website gets clean structure, proper titles and descriptions, so Google can find and index it. Nobody honest can guarantee a number-one ranking — but a fast, clear website is where ranking starts, and we build that foundation in." },
    { k:["social media","instagram chalana","facebook page chalana","posts bana","marketing","ads","advertising"],
      a:"Our focus is websites. Your website links to your Instagram and Facebook, and gives your followers somewhere to actually buy or book. We do not run daily social media posting — the website is the part that closes the sale." },
    { k:["logo","branding","brand identity","logo bana"],
      a:"If you already have a logo, we build the website around it. If not, we can set a clean name-and-symbol style for the website so it looks professional from day one. Tell us what you have on WhatsApp." },
    { k:["content","photos","pictures","tasveer","likhna","text kaun","menu ki photos"],
      a:"You give us your photos, prices and basic details — phone photos are fine. We write and arrange the words so the website reads professionally. No photos yet? We can start with clean placeholder visuals and swap yours in later." },
    { k:["training","how to use","chalana sikhao","use kaise","orders kaise milenge","samjhao"],
      a:"It is kept simple: orders and bookings reach you clearly, and we show you how everything works when your website goes live. If you never want to touch the tech side, the Care Package (PKR 5,000/month) handles updates for you." },
    { k:["contact","whatsapp","number","phone","call","email","instagram","facebook","rabta"],
      a:"You can reach us on WhatsApp at <b>+92 310 0113736</b>, by email at <b>qliqorastud@gmail.com</b>, or on Instagram <b>@qliqora.studio</b>. <a href='" + WA + "' target='_blank' rel='noopener'>Open WhatsApp</a> for the fastest reply." },
    { k:["order","buy","start","book karna","chahiye","banwana","banwao","shuru","get started","how it works","process"],
      a:"Starting is easy: <b>1)</b> Answer the easy questions on the " + DEMO_PAGE + " and leave your email and WhatsApp number <b>2)</b> We build your free demo <b>3)</b> 50% advance after you approve it <b>4)</b> Your website goes live." },
    { k:["thank","thanks","shukriya","great","nice","good","zabardast","acha hai"],
      a:"You are welcome. Whenever you are ready, the free demo is one tap away on the " + DEMO_PAGE + " — or message us on WhatsApp." },
    { k:["bye","allah hafiz","khuda hafiz","see you","later"],
      a:"Allah Hafiz. Your free demo will be waiting whenever you come back — the " + DEMO_PAGE + " takes two minutes." },
    { k:["hi","hello","hey","salam","assalam","aoa","salaam"],
      a:"Assalam-o-Alaikum, welcome to <b>Qliqora</b>. Ask me about <b>prices</b>, the <b>free demo</b>, <b>hosting</b>, <b>revisions</b> or <b>how it works</b> — or tap a topic below." }
  ];
  function normText(s){
    return " " + String(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim() + " ";
  }
  function answer(q){
    var s = normText(q), best = null, bestScore = 0;
    for(var i = 0; i < RULES.length; i++){
      var score = 0;
      for(var j = 0; j < RULES[i].k.length; j++){
        var kw = normText(RULES[i].k[j]).trim();
        if(!kw) continue;
        var hit = (kw.indexOf(" ") !== -1 || kw.length <= 3)
          ? s.indexOf(" " + kw + " ") !== -1
          : s.indexOf(kw) !== -1;
        if(hit) score += kw.split(" ").length * 2 + (kw.length > 5 ? 1 : 0);
      }
      if(score > bestScore){ bestScore = score; best = RULES[i]; }
    }
    if(best) return best.a;
    return "Good question — I can answer about <b>prices</b>, the <b>free demo</b>, <b>hosting and domain</b>, <b>revisions</b>, <b>payment</b>, <b>delivery time</b>, <b>booking</b>, <b>online stores</b> and our <b>work</b>. For anything else, <a href='" + WA + "' target='_blank' rel='noopener'>talk to us on WhatsApp</a>, or start on the " + DEMO_PAGE + ".";
  }
  function send(text){
    var q = (text || input.value || "").trim();
    if(!q) return;
    addMsg(q.replace(/</g,"&lt;"), "me");
    input.value = "";
    setTimeout(function(){ botSay(answer(q)); }, 350);
  }
  function openChat(prefill){
    if(!panel) return;
    panel.classList.add("open");
    if(!greeted){
      greeted = true;
      botSay("Assalam-o-Alaikum, welcome to <b>Qliqora</b>. Ask me about prices, the free demo, or our work — or tap a topic below.");
    }
    if(prefill){ input.value = prefill; }
    try{ input.focus(); }catch(e){}
  }
  window.__qliqoraOpenChat = function(summary){
    openChat("");
    if(summary){
      addMsg(summary.replace(/</g,"&lt;").replace(/\n/g,"<br>"), "me");
      setTimeout(function(){
        botSay("That is a complete brief — thank you. Send it to us on WhatsApp and we will build your free demo from it. <a href='" + WA + "' target='_blank' rel='noopener'>Open WhatsApp</a>.");
      }, 350);
    }
  };
  var chatBtn = document.getElementById("chatBtn");
  if(chatBtn && panel){
    chatBtn.addEventListener("click", function(){
      if(panel.classList.contains("open")){ panel.classList.remove("open"); }
      else{ openChat(""); }
    });
    document.getElementById("chatClose").addEventListener("click", function(){ panel.classList.remove("open"); });
    document.getElementById("chatSend").addEventListener("click", function(){ send(); });
    input.addEventListener("keydown", function(e){ if(e.key === "Enter"){ send(); } });
    document.querySelectorAll(".chat-chips button").forEach(function(b){
      b.addEventListener("click", function(){ send(b.getAttribute("data-q")); });
    });
  }
  /* hero badge: click opens chat with the demo question ready to send */
  var heroBadge = document.getElementById("heroBadge");
  if(heroBadge){
    heroBadge.addEventListener("click", function(){
      openChat("I want a free demo for my business");
    });
  }

  /* ---------- sliders (stores on home, packages page) ---------- */
  document.querySelectorAll("[data-slider]").forEach(function(root){
    var track = root.querySelector(".slider-track");
    var slides = root.querySelectorAll(".slide");
    var dotsBox = root.querySelector(".slider-dots");
    if(!track || !slides.length || !dotsBox) return;
    var idx = 0, dots = [];
    slides.forEach(function(_, i){
      var d = document.createElement("button");
      d.className = "slider-dot" + (i === 0 ? " on" : "");
      d.setAttribute("aria-label", "Go to slide " + (i + 1));
      d.addEventListener("click", function(){ goTo(i); });
      dotsBox.appendChild(d); dots.push(d);
    });
    function goTo(i){
      idx = (i + slides.length) % slides.length;
      track.style.transform = "translateX(" + (-idx * 100) + "%)";
      dots.forEach(function(d, j){ d.classList.toggle("on", j === idx); });
      slideSnd();
    }
    var prev = root.querySelector("[data-prev]"), next = root.querySelector("[data-next]");
    if(prev) prev.addEventListener("click", function(){ goTo(idx - 1); });
    if(next) next.addEventListener("click", function(){ goTo(idx + 1); });
    /* touch / pointer swipe, with click suppression so a swipe never taps a link */
    var view = root.querySelector(".slider-view"), startX = null, suppress = false;
    if(view){
      view.addEventListener("pointerdown", function(e){ startX = e.clientX; });
      view.addEventListener("pointerup", function(e){
        if(startX === null) return;
        var dx = e.clientX - startX; startX = null;
        if(Math.abs(dx) > 42){
          suppress = true;
          goTo(idx + (dx < 0 ? 1 : -1));
          setTimeout(function(){ suppress = false; }, 350);
        }
      });
      view.addEventListener("pointercancel", function(){ startX = null; });
      view.addEventListener("click", function(e){
        if(suppress){ e.preventDefault(); e.stopPropagation(); }
      }, true);
    }
  });

  /* ---------- hero store slideshow (home phone) ----------
     MANUAL ONLY (Rafay, 2026-12-11): no auto-slide, no repeated sound.
     The visitor swipes left/right or taps a dot; caption + dots follow.
     Movement sound = smooth slide sound, only on that manual change. */
  var heroShow = document.getElementById("heroShow");
  if(heroShow){
    var himgs = heroShow.querySelectorAll("img");
    var hName = document.getElementById("heroName");
    var hSub  = document.getElementById("heroSub");
    var hCap  = document.getElementById("heroCap");
    var hDotsBox = document.getElementById("heroDots");
    var hIdx = 0, hDots = [];
    /* preload every store image up front so no slide arrives late */
    himgs.forEach(function(im){ var p = new Image(); p.src = im.getAttribute("src"); });
    function heroGoTo(i){
      var next = (i + himgs.length) % himgs.length;
      if(next === hIdx) return;
      himgs[hIdx].classList.remove("on");
      himgs[next].classList.add("on");
      if(hDots[hIdx]) hDots[hIdx].classList.remove("on");
      if(hDots[next]) hDots[next].classList.add("on");
      hIdx = next;
      if(hCap && hName && hSub){
        hCap.classList.add("fading");
        setTimeout(function(){
          hName.textContent = himgs[hIdx].getAttribute("data-name") || "";
          hSub.textContent  = himgs[hIdx].getAttribute("data-sub") || "";
          hCap.classList.remove("fading");
        }, 200);
      }
      slideSnd();
    }
    himgs.forEach(function(im, i){
      var s = document.createElement("button");
      s.type = "button";
      if(i === 0) s.className = "on";
      s.setAttribute("aria-label", "Show " + (im.getAttribute("data-name") || ("store " + (i + 1))));
      s.addEventListener("click", function(){ heroGoTo(i); });
      hDotsBox.appendChild(s); hDots.push(s);
    });
    /* manual swipe only — vertical page scroll stays untouched */
    var hStartX = null;
    heroShow.addEventListener("pointerdown", function(e){ hStartX = e.clientX; });
    heroShow.addEventListener("pointerup", function(e){
      if(hStartX === null) return;
      var dx = e.clientX - hStartX; hStartX = null;
      if(Math.abs(dx) > 42) heroGoTo(hIdx + (dx < 0 ? 1 : -1));
    });
    heroShow.addEventListener("pointercancel", function(){ hStartX = null; });
  }

  /* ---------- Make Your Demo questionnaire (demo.html only) ----------
     Easy tap-style steps. The FINAL step always takes the visitor's
     email + WhatsApp number — both required, both validated — before
     the summary and WhatsApp brief can be sent. */
  var quiz = document.getElementById("quiz");
  if(quiz){
    var qBody = document.getElementById("quizBody"), qBack = document.getElementById("quizBack"),
        qNext = document.getElementById("quizNext"), qFill = document.getElementById("quizFill"),
        qLabel = document.getElementById("quizStepLabel"), qPct = document.getElementById("quizPct"),
        qHint = document.getElementById("quizHint");

    var STEPS = [
      {key:"type", q:"What kind of business is it?", sub:"Pick the closest one. This decides how your demo is built.", type:"single",
       opts:["Online store","Restaurant or cafe","Salon or beauty","Clinic or medical","Law firm","Bakery","Something else"]},
      {key:"name", q:"What is your business called?", sub:"The name your customers know you by.", type:"text", ph:"e.g. Verde Living"},
      {key:"palette", q:"Which colours feel like your business?", sub:"Tap a palette. We can adjust shades later — this sets the mood.", type:"single", swatch:true,
       opts:[{t:"Black & blood red", c:["#000000","#b3001b","#ffffff"]},
             {t:"Cream & deep green", c:["#f3ebd8","#14532d","#000000"]},
             {t:"Blue & white", c:["#0b3c6c","#3e92cc","#ffffff"]},
             {t:"Soft pink & white", c:["#fdf0f5","#d6336c","#ffffff"]},
             {t:"Gold & black", c:["#c9a227","#000000","#ffffff"]},
             {t:"Surprise me", c:["#b3001b","#3e92cc","#c9a227"]}]},
      {key:"font", q:"Which writing style do you like?", sub:"This is how headings on your website will feel.", type:"single", font:true,
       opts:[{t:"Bold & modern", f:"'Archivo',sans-serif", s:"Aa — Fresh bread, daily"},
             {t:"Clean & simple", f:"'Inter',sans-serif", s:"Aa — Fresh bread, daily"},
             {t:"Elegant serif", f:"Georgia,serif", s:"Aa — Fresh bread, daily"},
             {t:"Classic & formal", f:"'Times New Roman',serif", s:"Aa — Fresh bread, daily"}]},
      {key:"animation", q:"How should it move?", sub:"Animations make a website feel alive — or keep it calm and fast.", type:"single",
       opts:[{t:"Smooth & premium", s:"Gentle slides and fades, like a luxury brand"},
             {t:"Minimal & fast", s:"Almost no movement, loads instantly"},
             {t:"Bold & eye-catching", s:"Big entrances people remember"}]},
      {key:"design", q:"Overall look?", sub:"The first feeling a customer gets when your website opens.", type:"single",
       opts:[{t:"Dark & premium", s:"Black background, rich and serious"},
             {t:"Light & clean", s:"Bright, airy, easy to read"},
             {t:"Colourful & friendly", s:"Warm colours, welcoming feel"}]},
      {key:"layout", q:"How should pages be arranged?", sub:"You can change your mind after seeing the demo.", type:"single",
       opts:[{t:"Separate pages", s:"Home, services, gallery, contact — like a full website"},
             {t:"One clean page", s:"Everything on a single fast page"},
             {t:"Big photos first", s:"Your best pictures lead, details after"},
             {t:"Menu / products first", s:"Customers see what they can buy, immediately"}]},
      {key:"features", q:"What must your website do?", sub:"Pick as many as you need.", type:"multi",
       opts:["Online ordering","Booking / appointments","WhatsApp button","Photo gallery","Chat assistant","Menu & price list"]},
      {key:"pages", q:"Which pages do you need?", sub:"Pick as many as you need.", type:"multi",
       opts:["Home","Services / Menu","Shop","Gallery","About us","Contact"]},
      {key:"extra", q:"Anything else we should know?", sub:"Optional. A favourite colour, a website you like, anything.", type:"textarea", ph:"Type here, or just tap Next"},
      {key:"contact", q:"Where do we send your demo?", sub:"Your email and WhatsApp number — both are needed, so your free demo actually reaches you. No spam, only your demo.", type:"contact"}
    ];
    var LABELS = {type:"Business type", name:"Business name", palette:"Colour palette", font:"Font style",
      animation:"Animation style", design:"Design style", layout:"Layout", features:"Features",
      pages:"Pages", extra:"Anything else", email:"Email", phone:"WhatsApp number"};
    var answers = {}, step = 0, done = false;
    var customMain = "#000000", customAccent = "#b3001b", fontsOpen = false;
    var submitting = false, submitted = false;
    var ALL_FONTS = [
      {g:"Bold / Strong", fonts:["Montserrat","Oswald","Bebas Neue","Anton"]},
      {g:"Clean / Modern", fonts:["Poppins","Roboto","Open Sans","Lato"]},
      {g:"Elegant", fonts:["Playfair Display","Cormorant Garamond","Libre Baskerville","Cinzel"]},
      {g:"Handwritten / Cursive", fonts:["Great Vibes","Dancing Script","Pacifico","Caveat"]},
      {g:"Stylish / Display", fonts:["Abril Fatface","Lobster","Righteous","Alfa Slab One"]}
    ];

    function el(tag, cls, text){ var d = document.createElement(tag); if(cls) d.className = cls; if(text != null) d.textContent = text; return d; }
    function validEmail(v){ return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || "").trim()); }
    function validPhone(v){
      var d = String(v || "").replace(/[^\d]/g, "");
      return d.length >= 10 && d.length <= 15;
    }
    function valid(){
      var s = STEPS[step], a = answers[s.key];
      if(s.type === "single") return !!a;
      if(s.type === "multi") return !!(a && a.length);
      if(s.type === "text") return !!(a && a.trim());
      if(s.type === "contact") return validEmail(answers.email) && validPhone(answers.phone);
      return true;
    }
    function buildMessage(){
      var lines = ["Assalam-o-Alaikum, I want a free demo website for my business. Here is my brief:", ""];
      STEPS.forEach(function(s){
        if(s.key === "contact") return;
        var a = answers[s.key]; if(!a || (Array.isArray(a) && !a.length)) return;
        lines.push(LABELS[s.key] + ": " + (Array.isArray(a) ? a.join(", ") : a));
      });
      lines.push("Email: " + (answers.email || ""));
      lines.push("WhatsApp number: " + (answers.phone || ""));
      return lines.join("\n");
    }
    function render(){
      qHint.textContent = "";
      var total = STEPS.length;
      if(done){
        qLabel.textContent = "Your demo brief"; qPct.textContent = "100%"; qFill.style.width = "100%";
        qBack.textContent = "Back"; qNext.style.display = "none";
        qBody.innerHTML = "";
        var wrap = el("div", "quiz-done");
        wrap.appendChild(el("div", "big", "That is everything we need."));
        wrap.appendChild(el("p", "quiz-sub", "Check your answers below, then tap Submit — your brief comes straight to us and we build your free demo from it."));
        STEPS.forEach(function(s){
          if(s.key === "contact") return;
          var a = answers[s.key]; if(!a || (Array.isArray(a) && !a.length)) return;
          var row = el("div", "sum-row");
          row.appendChild(el("b", null, LABELS[s.key]));
          row.appendChild(el("span", null, Array.isArray(a) ? a.join(", ") : a));
          wrap.appendChild(row);
        });
        [["email", answers.email], ["phone", answers.phone]].forEach(function(pair){
          var row = el("div", "sum-row");
          row.appendChild(el("b", null, LABELS[pair[0]]));
          row.appendChild(el("span", null, pair[1] || ""));
          wrap.appendChild(row);
        });
        var msg = buildMessage();
        var thanks = el("div", "quiz-thanks"); thanks.style.display = "none";
        wrap.appendChild(thanks);
        var cta = el("div", "quiz-cta");
        var submitBtn = el("button", "btn", "Submit");
        submitBtn.type = "button";
        var wa = el("a", "btn btn-ghost", "Send on WhatsApp instead");
        wa.href = "https://wa.me/923100113736?text=" + encodeURIComponent(msg);
        wa.target = "_blank"; wa.rel = "noopener";
        var chat = el("button", "btn btn-ghost", "Continue in chat instead");
        chat.type = "button";
        chat.addEventListener("click", function(){
          if(window.__qliqoraOpenChat) window.__qliqoraOpenChat(msg);
        });
        function showThanks(failed){
          thanks.innerHTML = "";
          thanks.appendChild(el("h3", null, "Thank you — we have your brief."));
          thanks.appendChild(el("p", null, "Your free demo will be ready within 24 hours and sent to your email and WhatsApp number, made the way you asked. If you do not like it, one revision is included — just tell us what to change."));
          if(failed){
            thanks.appendChild(el("p", null, "To be safe, please also send your brief on WhatsApp with the button below, so nothing gets lost."));
            wa.classList.remove("btn-ghost");
          }
          thanks.style.display = "";
          submitBtn.style.display = "none";
          thanks.scrollIntoView({behavior:"smooth", block:"center"});
        }
        submitBtn.addEventListener("click", function(){
          if(submitting || submitted) return;
          submitting = true;
          submitBtn.disabled = true; submitBtn.textContent = "Sending...";
          var payload = {_subject:"New demo request \u2014 Qliqora website", _template:"table", _captcha:"false"};
          STEPS.forEach(function(st){
            if(st.key === "contact") return;
            var a = answers[st.key]; if(!a || (Array.isArray(a) && !a.length)) return;
            payload[LABELS[st.key]] = Array.isArray(a) ? a.join(", ") : a;
          });
          payload["Email"] = answers.email || "";
          payload["WhatsApp number"] = answers.phone || "";
          payload["Full brief"] = msg;
          fetch("https://formsubmit.co/ajax/qliqorastud@gmail.com", {
            method:"POST",
            headers:{"Content-Type":"application/json", "Accept":"application/json"},
            body: JSON.stringify(payload)
          }).then(function(r){
            if(!r.ok) throw new Error("send failed");
            return r.json().catch(function(){ return {}; });
          }).then(function(){
            submitted = true; submitting = false; showThanks(false);
          }).catch(function(){
            submitted = true; submitting = false; showThanks(true);
          });
        });
        cta.appendChild(submitBtn); cta.appendChild(wa); cta.appendChild(chat);
        wrap.appendChild(cta);
        qBody.appendChild(wrap);
        return;
      }
      qNext.style.display = "";
      qBack.textContent = "Back";
      var s = STEPS[step];
      qLabel.textContent = "Step " + (step + 1) + " of " + total;
      var p = Math.round((step + 1) / total * 100);
      qPct.textContent = p + "%"; qFill.style.width = p + "%";
      qBack.disabled = (step === 0);
      qNext.textContent = (step === total - 1) ? "See summary" : "Next";
      qNext.disabled = !valid();
      qBody.innerHTML = "";
      qBody.appendChild(el("div", "quiz-q", s.q));
      qBody.appendChild(el("p", "quiz-sub", s.sub));
      if(s.type === "single" || s.type === "multi"){
        var grid = el("div", "opts" + (s.opts.length > 4 ? " two" : ""));
        s.opts.forEach(function(o){
          var text = (typeof o === "string") ? o : o.t;
          var b = el("button", "opt"); b.type = "button";
          if(s.swatch){
            var sw = el("span", "swatches");
            o.c.forEach(function(c){ var i = el("i"); i.style.background = c; sw.appendChild(i); });
            b.appendChild(sw);
          }
          var tx = el("span");
          if(s.font){
            var fs = el("span", "font-sample", o.s); fs.style.fontFamily = o.f;
            tx.appendChild(fs); tx.appendChild(el("small", null, text));
          }else{
            tx.appendChild(document.createTextNode(text));
            if(o.s) tx.appendChild(el("small", null, o.s));
          }
          b.appendChild(tx);
          var tick = el("span", "tick", "");
          b.appendChild(tick);
          var sel = (s.type === "single") ? (answers[s.key] === text) : ((answers[s.key] || []).indexOf(text) > -1);
          if(sel){ b.classList.add("sel"); tick.textContent = "✓"; }
          b.addEventListener("click", function(){
            if(s.type === "single"){
              answers[s.key] = text; render();
              setTimeout(function(){ if(step < STEPS.length - 1){ step++; render(); } }, 260);
            }else{
              var a = answers[s.key] || []; var i = a.indexOf(text);
              if(i > -1) a.splice(i, 1); else a.push(text);
              answers[s.key] = a; render();
            }
          });
          grid.appendChild(b);
        });
        qBody.appendChild(grid);
        if(s.key === "palette"){
          var isCustom = String(answers.palette || "").indexOf("Custom:") === 0;
          if(isCustom){
            var m = /main\s*(#[0-9a-fA-F]{6}).*accent\s*(#[0-9a-fA-F]{6})/.exec(answers.palette);
            if(m){ customMain = m[1]; customAccent = m[2]; }
          }
          var box = el("div", "custom-colours" + (isCustom ? " sel" : ""));
          box.appendChild(el("h3", null, "Customise your own colours"));
          box.appendChild(el("p", null, "None of the palettes above feel right? Pick your own main colour and accent colour."));
          var preview = el("div", "colour-preview");
          var pvMain = el("i"), pvAccent = el("i");
          preview.appendChild(pvMain); preview.appendChild(pvAccent);
          function paint(){
            pvMain.style.background = customMain; pvAccent.style.background = customAccent;
          }
          [["Main colour", "main"], ["Accent colour", "accent"]].forEach(function(pair){
            var row = el("div", "colour-row");
            var lab = el("label", null, pair[0]);
            var pick = document.createElement("input");
            pick.type = "color"; pick.className = "colour-pick";
            pick.value = (pair[1] === "main") ? customMain : customAccent;
            pick.setAttribute("aria-label", pair[0]);
            var hex = el("span", "hex", pick.value);
            pick.addEventListener("input", function(){
              if(pair[1] === "main") customMain = pick.value; else customAccent = pick.value;
              hex.textContent = pick.value;
              answers.palette = "Custom: main " + customMain + ", accent " + customAccent;
              box.classList.add("sel");
              var opts = grid.querySelectorAll(".opt");
              for(var i = 0; i < opts.length; i++){
                opts[i].classList.remove("sel");
                var tk = opts[i].querySelector(".tick"); if(tk) tk.textContent = "";
              }
              paint(); qNext.disabled = false;
              qHint.textContent = "Your custom colours are selected — tap Next.";
            });
            row.appendChild(lab); row.appendChild(pick); row.appendChild(hex);
            box.appendChild(row);
          });
          box.appendChild(preview); paint();
          qBody.appendChild(box);
          if(isCustom) qHint.textContent = "Your custom colours are selected — tap Next.";
        }
        if(s.key === "font"){
          var toggle = el("button", "fonts-toggle" + (fontsOpen ? " open" : ""));
          toggle.type = "button";
          toggle.setAttribute("aria-expanded", fontsOpen ? "true" : "false");
          toggle.appendChild(el("span", null, fontsOpen ? "Hide all fonts" : "See all fonts"));
          toggle.appendChild(el("span", "chev", "\u2304"));
          var all = el("div", "fonts-all" + (fontsOpen ? " open" : ""));
          ALL_FONTS.forEach(function(group){
            var g = el("div", "font-group");
            g.appendChild(el("h4", null, group.g));
            var fg = el("div", "font-grid");
            group.fonts.forEach(function(fname){
              var fb = el("button", "font-opt" + (answers.font === fname ? " sel" : ""));
              fb.type = "button";
              var fs = el("span", "fs", "Aa — Your Business");
              fs.style.fontFamily = "'" + fname + "',sans-serif";
              fb.appendChild(fs);
              fb.appendChild(el("small", null, fname));
              fb.addEventListener("click", function(){
                answers.font = fname; render();
                setTimeout(function(){ if(step < STEPS.length - 1){ step++; render(); } }, 260);
              });
              fg.appendChild(fb);
            });
            g.appendChild(fg); all.appendChild(g);
          });
          toggle.addEventListener("click", function(){
            fontsOpen = !fontsOpen;
            toggle.classList.toggle("open", fontsOpen);
            all.classList.toggle("open", fontsOpen);
            toggle.setAttribute("aria-expanded", fontsOpen ? "true" : "false");
            toggle.firstChild.textContent = fontsOpen ? "Hide all fonts" : "See all fonts";
          });
          qBody.appendChild(toggle);
          qBody.appendChild(all);
        }
        if(s.type === "multi") qHint.textContent = "Pick at least one, then tap Next.";
      }else if(s.type === "contact"){
        var fields = [
          {key:"email", label:"Email address", ph:"e.g. yourname@gmail.com", type:"email", err:"Please enter a valid email address.", check:validEmail},
          {key:"phone", label:"WhatsApp number", ph:"e.g. 0300 1234567", type:"tel", err:"Please enter a valid WhatsApp number with digits.", check:validPhone}
        ];
        fields.forEach(function(f){
          var box = el("div", "quiz-field");
          var lab = el("label", "quiz-label", f.label);
          lab.setAttribute("for", "quiz-" + f.key);
          var inp = document.createElement("input");
          inp.className = "quiz-input"; inp.id = "quiz-" + f.key;
          inp.type = f.type; inp.placeholder = f.ph;
          inp.setAttribute("autocomplete", f.key === "email" ? "email" : "tel");
          inp.value = answers[f.key] || "";
          var err = el("p", "quiz-err", f.err);
          inp.addEventListener("input", function(){
            answers[f.key] = inp.value;
            err.classList.toggle("show", !!inp.value && !f.check(inp.value));
            qNext.disabled = !valid();
          });
          inp.addEventListener("blur", function(){
            err.classList.toggle("show", !f.check(inp.value));
          });
          box.appendChild(lab); box.appendChild(inp); box.appendChild(err);
          qBody.appendChild(box);
        });
        qHint.textContent = "Both are required — your demo is sent to your email and WhatsApp.";
      }else{
        var inp2 = document.createElement(s.type === "textarea" ? "textarea" : "input");
        inp2.className = "quiz-input"; inp2.placeholder = s.ph || "";
        inp2.value = answers[s.key] || "";
        inp2.addEventListener("input", function(){ answers[s.key] = inp2.value; qNext.disabled = !valid(); });
        qBody.appendChild(inp2);
        if(s.type === "text") setTimeout(function(){ inp2.focus(); }, 60);
      }
    }
    qBack.addEventListener("click", function(){
      if(done){ done = false; step = STEPS.length - 1; render(); return; }
      if(step > 0){ step--; render(); }
    });
    qNext.addEventListener("click", function(){
      if(!valid()){
        qHint.textContent = (STEPS[step].type === "contact")
          ? "Please enter a valid email and WhatsApp number to finish."
          : "Pick an option above to continue.";
        return;
      }
      if(step < STEPS.length - 1){ step++; render(); }
      else{ done = true; render(); quiz.scrollIntoView({behavior:"smooth", block:"start"}); }
    });
    render();
  }

  /* ---------- footer year ---------- */
  var y = document.getElementById("yr");
  if(y){ y.textContent = new Date().getFullYear(); }
})();
