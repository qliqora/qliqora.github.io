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
  function chime(){ tone(659.25, 0, 0.35, 0.06); tone(987.77, 0.09, 0.45, 0.05); }
  function clickSnd(){ tone(1250, 0, 0.07, 0.018, "triangle"); }

  document.addEventListener("click", function(e){
    var t = e.target.closest(".btn, .chip, .chat-chips button, .back-btn, .contact-card");
    if(t) clickSnd();
  });

  /* ---------- entrance gate (home only) ---------- */
  var gate = document.getElementById("gate");
  if(gate){
    var entered = false;
    try{ entered = sessionStorage.getItem("q_entered") === "1"; }catch(e){}
    if(entered){ gate.style.display = "none"; }
    else{
      document.body.style.overflow = "hidden";
      var dismissGate = function(){
        if(gate.classList.contains("gone")) return;
        try{ chime(); }catch(e){ /* sound must never block entry */ }
        try{ sessionStorage.setItem("q_entered", "1"); }catch(e){}
        gate.classList.add("gone");
        document.body.style.overflow = "";
        setTimeout(function(){ gate.style.display = "none"; }, 700);
      };
      var enterBtn = document.getElementById("enterBtn");
      if(enterBtn){
        enterBtn.addEventListener("click", dismissGate);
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
      a:"Our prices are simple. <b>Premium Business Website — PKR 15,000</b> (limited-time offer: PKR 10,000). <b>Online Store — PKR 15,000.</b> <b>One-Page Website — PKR 15,000.</b> <b>Care Package — PKR 5,000/month.</b> Full details are on the Packages page." },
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

  /* ---------- footer year ---------- */
  var y = document.getElementById("yr");
  if(y){ y.textContent = new Date().getFullYear(); }
})();
