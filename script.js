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

  var RULES = [
    { k:["price","cost","rate","charge","package","pkr","kitna","fees"],
      a:"Our prices are simple. <b>Premium Business Website — PKR 15,000</b> (limited-time offer: PKR 10,000). <b>Online Store — PKR 15,000.</b> <b>One-Page Website — PKR 10,000.</b> <b>Care Package — PKR 5,000/month.</b> Full details are on the Packages page." },
    { k:["demo","free","sample","example","dekh"],
      a:"Your first demo is <b>free</b>. We build your own business as a sample website, you see it on your phone, and only then decide. Nothing to lose. <a href='" + WA + "' target='_blank' rel='noopener'>Start your free demo on WhatsApp</a>." },
    { k:["order","buy","start","book","chahiye","banwana"],
      a:"Starting is easy: <b>1)</b> Free demo of your business <b>2)</b> 50% advance <b>3)</b> We build it <b>4)</b> Your website goes live. <a href='" + WA + "' target='_blank' rel='noopener'>Message us on WhatsApp</a> to begin." },
    { k:["time","long","days","duration","kab"],
      a:"A one-page website takes a few days. Bigger stores usually go live within one to two weeks, depending on pages and products." },
    { k:["contact","whatsapp","number","phone","call","email"],
      a:"You can reach us on WhatsApp at <b>+92 310 0113736</b> or by email at <b>qliqorastud@gmail.com</b>. <a href='" + WA + "' target='_blank' rel='noopener'>Open WhatsApp</a>." },
    { k:["work","portfolio","projects","sites","website banayi","clients"],
      a:"We have built live demo websites for a home store, an electronics shop, restaurants, a clinic, a law firm, a salon and a bakery. See them all on the <b>Work</b> page — every one opens live." },
    { k:["store","shop","ecommerce","e-commerce","sell online"],
      a:"Our <b>Online Store</b> package (PKR 15,000) gives you products, a cart and an Order Now checkout — Cash on Delivery, card or mobile wallet. Your customers order without flooding your DMs." },
    { k:["hi","hello","salam","aoa","hey","assalam"],
      a:"Welcome to Qliqora. Ask me about <b>prices</b>, the <b>free demo</b>, or <b>how it works</b> — or tap WhatsApp below and talk to us directly." }
  ];
  function answer(q){
    var s = " " + q.toLowerCase() + " ";
    for(var i=0;i<RULES.length;i++){
      for(var j=0;j<RULES[i].k.length;j++){
        if(s.indexOf(RULES[i].k[j]) !== -1) return RULES[i].a;
      }
    }
    return "I can help with <b>prices</b>, the <b>free demo</b>, our <b>work</b>, or <b>how ordering works</b>. For anything else, <a href='" + WA + "' target='_blank' rel='noopener'>talk to us on WhatsApp</a> — we reply there.";
  }
  function send(text){
    var q = (text || input.value || "").trim();
    if(!q) return;
    addMsg(q.replace(/</g,"&lt;"), "me");
    input.value = "";
    setTimeout(function(){ botSay(answer(q)); }, 350);
  }
  var chatBtn = document.getElementById("chatBtn");
  if(chatBtn && panel){
    chatBtn.addEventListener("click", function(){
      panel.classList.toggle("open");
      if(panel.classList.contains("open") && !greeted){
        greeted = true;
        botSay("Assalam-o-Alaikum, welcome to <b>Qliqora</b>. Ask me about prices, the free demo, or our work — or tap a topic below.");
      }
    });
    document.getElementById("chatClose").addEventListener("click", function(){ panel.classList.remove("open"); });
    document.getElementById("chatSend").addEventListener("click", function(){ send(); });
    input.addEventListener("keydown", function(e){ if(e.key === "Enter"){ send(); } });
    document.querySelectorAll(".chat-chips button").forEach(function(b){
      b.addEventListener("click", function(){ send(b.getAttribute("data-q")); });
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
     All 8 stores crossfade one by one; caption + dots follow.
     Movement sound = smooth whoosh only, and only after first touch. */
  var heroShow = document.getElementById("heroShow");
  if(heroShow){
    var himgs = heroShow.querySelectorAll("img");
    var hName = document.getElementById("heroName");
    var hSub  = document.getElementById("heroSub");
    var hCap  = document.getElementById("heroCap");
    var hDotsBox = document.getElementById("heroDots");
    var hIdx = 0, hDots = [], hVisible = true, hTimer = null;
    /* preload every store image up front so no slide arrives late */
    himgs.forEach(function(im){ var p = new Image(); p.src = im.getAttribute("src"); });
    himgs.forEach(function(_, i){
      var s = document.createElement("span");
      if(i === 0) s.className = "on";
      hDotsBox.appendChild(s); hDots.push(s);
    });
    var hReduce = false;
    try{ hReduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; }catch(e){}
    function heroNext(){
      var next = (hIdx + 1) % himgs.length;
      himgs[hIdx].classList.remove("on");
      himgs[next].classList.add("on");
      hDots[hIdx].classList.remove("on");
      hDots[next].classList.add("on");
      hIdx = next;
      if(hCap && hName && hSub){
        hCap.classList.add("fading");
        setTimeout(function(){
          hName.textContent = himgs[hIdx].getAttribute("data-name") || "";
          hSub.textContent  = himgs[hIdx].getAttribute("data-sub") || "";
          hCap.classList.remove("fading");
        }, 200);
      }
      if(interacted && hVisible && !document.hidden) slideSnd();
    }
    if(!hReduce && himgs.length > 1){
      hTimer = setInterval(function(){
        if(hVisible && !document.hidden) heroNext();
      }, 2200);
      if("IntersectionObserver" in window){
        new IntersectionObserver(function(en){
          hVisible = en[0].isIntersecting;
        }, {threshold: 0.25}).observe(heroShow);
      }
    }
  }

  /* ---------- footer year ---------- */
  var y = document.getElementById("yr");
  if(y){ y.textContent = new Date().getFullYear(); }
})();
