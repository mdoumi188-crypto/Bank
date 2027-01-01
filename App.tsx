import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft, ArrowRight, ArrowUpRight, Bell, Car, Check, ChevronRight, Clapperboard,
  CreditCard, Dumbbell, Eye, EyeOff, Flashlight, Gift, Globe, Grid2x2, Home, Hotel, Info,
  LayoutGrid, Lock, LogOut, Moon, MoreHorizontal, Nfc, Percent, Plane, QrCode, Receipt,
  ScanLine, Search, Settings, ShieldCheck, ShoppingBag, Smartphone, Snowflake, Sparkles,
  Sun, Ticket, Unlock, Upload, UtensilsCrossed, Wallet, X,
} from "lucide-react";
import { createClient, SdkRequestError } from "@app/sdk";
import { api, type BankState, type Promo, type Transaction } from "./api";

const client = createClient(api);
type Tab = "accueil" | "cartes" | "experiences" | "menu" | "promo";
type Sheet = null | "details" | "virement" | "paiement" | "recharge" | "simplepay" | "quick" | "gestion" | "notifs" | "experience";
type ExpView = null | "trip" | "deals";

const V = "#7B00FF";
const fmt = (centimes: number, signed = false) => {
  const v = centimes / 100;
  const s = Math.abs(v).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const sign = signed ? (v > 0 ? "+ " : v < 0 ? "- " : "") : v < 0 ? "- " : "";
  return `${sign}${s} DH`;
};
const fmtTight = (centimes: number) =>
  `${(Math.abs(centimes) / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}DH`;
const parseAmount = (raw: string) => {
  const n = Number(raw.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : 0;
};
const dayLabel = (iso: string) =>
  new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
const dateLabel = (iso: string) => {
  const d = new Date(iso);
  const today = new Date();
  const yest = new Date(today); yest.setDate(today.getDate() - 1);
  const day = d.toDateString() === today.toDateString() ? "Aujourd'hui"
    : d.toDateString() === yest.toDateString() ? "Hier" : dayLabel(iso);
  return `${day} · ${d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`;
};

const txIcon = (t: Transaction) => {
  if (t.kind === "promo") return <Gift size={20} />;
  if (t.kind === "virement") return <ArrowUpRight size={20} />;
  if (t.kind === "recharge") return <Smartphone size={20} />;
  if (t.kind === "simplepay" || t.kind === "reception") return <QrCode size={20} />;
  return <Receipt size={20} />;
};type Exp = { id: string; section: string; title: string; sub: string; badge: string; icon: React.ReactNode; priceCentimes: number; action: string; label: string; cat?: string };
const EXPERIENCES: Exp[] = [
  { id: "hotel", section: "Simple Trip", title: "Réserve ton hôtel", sub: "+2,8 millions d'hébergements dans le monde, trouve le tien en quelques secondes.", badge: "Cashback 10%", icon: <Hotel size={24} />, priceCentimes: 45000, action: "Réserver · 450,00 DH", label: "Hôtel · Simple Trip" },
  { id: "dotation", section: "Simple Trip", title: "Active tes dotations internationales", sub: "Dotation Voyage et E-com en quelques clics, paie sans frais partout dans le monde.", badge: "Sans frais", icon: <Globe size={24} />, priceCentimes: 0, action: "Activer la dotation", label: "Dotation internationale" },
  { id: "cartesv", section: "Simple Trip", title: "Active tes cartes virtuelles", sub: "Paie en ligne en toute sécurité avec une carte virtuelle générée instantanément.", badge: "Instantané", icon: <CreditCard size={24} />, priceCentimes: 0, action: "Voir ma carte", label: "Cartes virtuelles" },
  { id: "jawaz", section: "Simple Trip", title: "Recharge ton pass JAWAZ", sub: "Recharge ton pass autoroute directement depuis l'app. Zéro file, zéro stress.", badge: "+50 DH offerts*", icon: <Car size={24} />, priceCentimes: 5000, action: "Recharger · 50,00 DH", label: "Recharge pass JAWAZ" },
  { id: "vol", section: "Simple Trip", title: "Vols & trains", sub: "Billets en quelques touches, tarifs exclusifs.", badge: "-15%", icon: <Plane size={24} />, priceCentimes: 89900, action: "Réserver · 899,00 DH", label: "Billet · Simple Trip" },
  { id: "sushi", section: "Simple Deals", title: "Sushi Club", sub: "Restauration", badge: "-15%", icon: <UtensilsCrossed size={24} />, priceCentimes: 0, action: "Voir mes codes resto", label: "Sushi Club", cat: "Restauration" },
  { id: "resto", section: "Simple Deals", title: "Restauration", sub: "Partenaires gourmands", badge: "-20%", icon: <UtensilsCrossed size={24} />, priceCentimes: 0, action: "Voir mes codes resto", label: "Restauration", cat: "Restauration" },
  { id: "shopping", section: "Simple Deals", title: "Shopping", sub: "Mode, tech, beauté", badge: "Jusqu'à -50%", icon: <ShoppingBag size={24} />, priceCentimes: 0, action: "Voir mes codes shopping", label: "Shopping", cat: "Shopping" },
  { id: "beaute", section: "Simple Deals", title: "Beauté & soins", sub: "Avantage Mastercard", badge: "-10%", icon: <Sparkles size={24} />, priceCentimes: 0, action: "Voir mes codes beauté", label: "Beauté", cat: "Shopping" },
  { id: "cine", section: "Simple Deals", title: "Cinéma & loisirs", sub: "Séances du week-end", badge: "-50%", icon: <Clapperboard size={24} />, priceCentimes: 6000, action: "Acheter · 60,00 DH", label: "Cinéma · Simple Deals", cat: "Culture & Loisirs" },
  { id: "sport", section: "Simple Deals", title: "Sport & fitness", sub: "Salles partenaires", badge: "-30%", icon: <Dumbbell size={24} />, priceCentimes: 19900, action: "S'abonner · 199,00 DH", label: "Sport · Simple Deals", cat: "Culture & Loisirs" },
];

function QrPattern({ seed }: { seed: string }) {
  const cells = useMemo(() => {
    let h = 2166136261;
    const out: boolean[] = [];
    for (let i = 0; i < 21 * 21; i++) {
      h ^= seed.charCodeAt(i % Math.max(seed.length, 1)) + i;
      h = Math.imul(h, 16777619);
      out.push(((h >>> 13) & 1) === 1);
    }
    const finder = (x: number, y: number) => {
      const inBox = (bx: number, by: number) => x >= bx && x < bx + 7 && y >= by && y < by + 7;
      if (!inBox(0, 0) && !inBox(14, 0) && !inBox(0, 14)) return null;
      const lx = x >= 14 ? x - 14 : x; const ly = y >= 14 ? y - 14 : y;
      return lx === 0 || lx === 6 || ly === 0 || ly === 6 || (lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4);
    };
    return out.map((v, i) => finder(i % 21, Math.floor(i / 21)) ?? v);
  }, [seed]);
  return (
    <div className="grid grid-cols-[repeat(21,1fr)] w-52 h-52 max-w-full bg-white p-3 rounded-3xl shadow-inner" aria-label="QR code de réception">
      {cells.map((on, i) => <div key={i} className={on ? "bg-[#14101F]" : "bg-white"} />)}
    </div>
  );
}/* Kasbah au coucher du soleil, comme la carte virtuelle des captures */
function KasbahCard({ locked, cardInfo }: { locked: boolean; cardInfo: boolean }) {
  return (
    <div className={`relative overflow-hidden rounded-[1.4rem] aspect-[1.62/1] text-white shadow-2xl shadow-violet-600/30 transition ${locked ? "grayscale opacity-85" : ""}`}
      style={{ background: "linear-gradient(180deg,#7FB2D9 0%,#D9A7C7 38%,#F2C49B 62%,#C97B4A 100%)"[STRIPPED 24 bytes]"0 0 400 250" className="absolute inset-0 w-full h-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <circle cx="322" cy="52" r="26" fill="#FFE9C9" opacity=".85" />
        <path d="M0 250 L70 205 L150 228 L240 200 L330 226 L400 208 L400 250 Z" fill="#A85B32" opacity=".8" />
        <path d="M0 250 L110 222 L220 240 L400 224 L400 250 Z" fill="#7C3F22" />
        <g fill="#8A4B2A">
          <rect x="118" y="98" width="164" height="86" rx="4" />
          <rect x="104" y="78" width="42" height="106" rx="4" />
          <rect x="254" y="78" width="42" height="106" rx="4" />
          <rect x="178" y="66" width="44" height="118" rx="4" />
        </g>
        <g fill="#6E3A20">
          <rect x="100" y="70" width="50" height="12" rx="3" /><rect x="250" y="70" width="50" height="12" rx="3" />
          <rect x="174" y="58" width="52" height="12" rx="3" /><rect x="112" y="90" width="176" height="10" rx="3" />
        </g>
        <g fill="#FFD9A0">
          {[122, 140, 196, 214, 268, 282].map((x) => <rect key={x} x={x} y="104" width="7" height="12" rx="3" />)}
          {[132, 200, 274].map((x) => <rect key={x} x={x} y="132" width="7" height="12" rx="3" />)}
          <rect x="193" y="150" width="14" height="34" rx="7" />
        </g>
        <path d="M96 196 Q200 214 304 196 L292 206 Q200 222 108 206 Z" fill="#5C2E18" opacity=".55" />
      </svg>
      <div className="relative h-full flex flex-col justify-between p-5">
        <div className="flex justify-between items-start">
          <span className="text-[clamp(1.3rem,6vw,1.7rem)] font-extrabold tracking-tight drop-shadow">malikbank<span style={{ color: V }}>.</span></span>
          <span className="flex items-center gap-2 text-sm font-medium drop-shadow">virtual <Nfc size={19} /></span>
        </div>
        <div>
          <p className="tracking-[.16em] font-semibold text-[clamp(.85rem,4vw,1rem)] drop-shadow">
            {cardInfo ? "5312 8841 1000 2027" : "5312 •••• •••• 2027"}
          </p>
          <div className="mt-1.5 flex justify-between items-end">
            <span className="text-[11px] opacity-95 drop-shadow">MALIKBANK · 09/28{cardInfo ? " · CVV 427" : ""}</span>
            <span className="text-[clamp(1.4rem,6vw,1.9rem)] font-extrabold italic leading-none drop-shadow">【entity-VISA¦canonical_name=VISA】</span>
          </div>
        </div>
      </div>
      {locked && (
        <p className="absolute top-16 left-5 flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1.5 text-xs font-bold"><Snowflake size={14} /> Carte gelée</p>
      )}
    </div>
  );
}

/* Escalator line-art, écran d'accueil des captures */
function Escalator() {
  return[STRIPPED 20 bytes]"0 0 320 240" className="w-full max-w-[300px] mx-auto" aria-hidden>
      <g fill="none" stroke="var(--muted)" strokeWidth="3" strokeLinecap="round">
        <path d="M40 205 L150 95 L205 95 L285 20" opacity=".45" />
        <path d="M70 220 L175 110 L228 110 L300 42" opacity=".7" />
        <path d="M40 205 Q30 178 58 172 L120 172" />
        <path d="M285 20 Q308 8 306 34 L306 62" opacity=".7" />
      </g>
      <g stroke="#14101F" strokeWidth="7" strokeLinecap="round">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <line key={i} x1={86 + i * 17} y1={196 - i * 17} x2={118 + i * 17} y2={196 - i * 17} opacity={0.25 + i * 0.11} />
        ))}
      </g>
      <path d="M52 228 L268 228" stroke={V} strokeWidth="5" strokeLinecap="round" />
      <circle cx="262" cy="52" r="7" fill={V} />
      <circle cx="70" cy="150" r="5" fill={V} opacity=".6" />
    </svg>
  );
}  );

  const subHeader = (title: string, back: () => void) => (
    <header className="flex items-center gap-3">
      <button type="button" aria-label="Retour" onClick={back} className="w-10 h-10 shrink-0 rounded-full bg-[var(--surface)] border border-[var(--line)] flex items-center justify-center"><ArrowLeft size={19} /></button>
      <h1 className="flex-1 text-center font-bold [overflow-wrap:anywhere]">{title}</h1>
      <button type="button" aria-label="Rechercher une opération" onClick={() => { setTab("accueil"); setExpView(null); setSearchOpen(true); }} className="w-10 h-10 shrink-0 rounded-full bg-[var(--surface)] border border-[var(--line)] flex items-center justify-center"><Search size={19} /></button>
    </header>
  );

  const openExp = (e: Exp) => { setExp(e); setSheet("experience"); };

  return (
    <div data-safe-area-inset-root className={`${dark ? "theme-dark" : ""} min-h-dvh bg-[var(--bg)] text-[var(--ink)] overflow-x-clip`}
      style={{ boxSizing: "border-box", paddingTop: "var(--safe-area-inset-top)" }}>
      <div className="mx-auto w-full max-w-[480px] min-h-dvh relative sm:shadow-2xl sm:shadow-violet-900/10 bg-[var(--bg)]">

        {!loggedIn ? (
          <main className="anim-rise px-6 pt-6 pb-10 flex flex-col min-h-[calc(100dvh-var(--safe-area-inset-top))]">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[1.65rem] font-extrabold tracking-tight">malikbank<span className="text-[#7B00FF]">.</span></span>
              <button type="button" onClick={() => setDark(!dark)} aria-label={dark ? "Passer en Light Mode" : "Passer en Dark Mode"}
                className={`flex items-center gap-2 rounded-full p-1.5 pr-4 font-bold text-sm shadow-lg transition active:scale-95 ${dark ? "bg-white text-black" : "bg-[#14101F] text-white"}`}>
                <span className={`w-9 h-9 rounded-full flex items-center justify-center ${dark ? "bg-[#14101F] text-white" : "bg-white text-[#7B00FF]"}`}>
                  {dark ? <Moon size={19} /> : <Sun size={19} />}
                </span>
                {dark ? "Dark Mode" : "Light Mode"}
              </button>
            </div>

            {authView === "landing" ? (
              <>
                <div className="mt-10"><Escalator /></div>

                <h1 className="mt-8 text-[clamp(1.9rem,8vw,2.5rem)] leading-[1.12] font-extrabold">
                  Ouvre ton compte.<br />C'est gratuit,<br />pour toujours.
                </h1>
                <p className="mt-3 text-[var(--muted)] leading-relaxed">
                  Où que tu sois. Inscris tes informations et entre directement avec <b className="text-[var(--ink)]">2 000,00 DH offerts</b> sur ton compte.
                </p>

                <div className="mt-auto pt-10">
                  <button type="button" onClick={() => { setAuthView("register"); setAuthError(""); }} className={`${primaryBtn} px-10 py-4 text-base`}>Commencer</button>
                  <p className="mt-5 text-sm text-[var(--muted)]">
                    Tu as déjà un compte ?{" "}
                    <button type="button" onClick={() => { setAuthView("login"); setAuthError(""); }} className="font-bold text-[#7B00FF]">Se connecter</button>
                  </p>
                  <p className="mt-4 flex items-start gap-1.5 text-xs text-[var(--muted)]">
                    <ShieldCheck size={15} className="shrink-0 mt-px text-[#7B00FF]" />
                    Ton compte malikbank est lié à ton compte Meta AI : aucun mot de passe à retenir, et ton solde te suit à chaque connexion.
                  </p>
                </div>
              </>
            ) : (
              <div className="anim-pop mt-8 flex flex-col flex-1">
                <button type="button" aria-label="Retour" onClick={() => { setAuthView("landing"); setAuthError(""); }}
                  className="w-10 h-10 rounded-full bg-[var(--surface)] border border-[var(--line)] flex items-center justify-center"><ArrowLeft size={19} /></button>

                {authView === "register" ? (
                  <>
                    <h1 className="mt-6 text-[clamp(1.7rem,7.5vw,2.2rem)] leading-tight font-extrabold">Inscris tes informations</h1>
                    <p className="mt-2 text-[var(--muted)] leading-relaxed">
                      Crée ton compte malikbank et entre directement avec <b className="text-[var(--ink)]">2 000,00 DH offerts</b>.
                    </p>
                    <div className="mt-6 space-y-3">
                      <label className="block text-sm font-semibold">Nom complet
                        <input className={`${inputCls} mt-1.5`} placeholder="Ex : Malik Amine" autoComplete="name"
                          value={regName} onChange={(e) => setRegName(e.target.value)} />
                      </label>
                      <label className="block text-sm font-semibold">Adresse e-mail
                        <input className={`${inputCls} mt-1.5`} placeholder="nom@exemple.com" type="email" autoComplete="email"
                          value={regEmail} onChange={(e) => setRegEmail(e.target.value)}
                          onKeyDown={(e) => { if (e.key === "Enter") void submitRegister(); }} />
                      </label>
                    </div>
                    {authError && <p className="mt-4 rounded-2xl bg-red-500/10 text-red-600 px-4 py-3 text-sm font-medium [overflow-wrap:anywhere]" role="alert">{authError}</p>}
                    <div className="mt-auto pt-10">
                      <button type="button" disabled={busy} onClick={submitRegister} className={`${primaryBtn} w-full py-4 text-base`}>
                        {busy ? "Création du compte…" : "Créer mon compte · 2 000,00 DH offerts"}
                      </button>
                      <p className="mt-5 text-sm text-[var(--muted)]">
                        Tu as déjà un compte ?{" "}
                        <button type="button" onClick={() => { setAuthView("login"); setAuthError(""); }} className="font-bold text-[#7B00FF]">Se connecter</button>
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <h1 className="mt-6 text-[clamp(1.7rem,7.5vw,2.2rem)] leading-tight font-extrabold">Se connecter</h1>
                    <p className="mt-2 text-[var(--muted)] leading-relaxed">
                      Saisis l'e-mail que tu avais utilisé lors de ton inscription, et tu continues exactement où tu t'étais arrêté : solde, opérations et codes.
                    </p>
                    <div className="mt-6">
                      <label className="block text-sm font-semibold">Adresse e-mail d'inscription
                        <input className={`${inputCls} mt-1.5`} placeholder="nom@exemple.com" type="email" autoComplete="email"
                          value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)}
                          onKeyDown={(e) => { if (e.key === "Enter") void submitLogin(); }} />
                      </label>
                    </div>
                    {authError && <p className="mt-4 rounded-2xl bg-red-500/10 text-red-600 px-4 py-3 text-sm font-medium [overflow-wrap:anywhere]" role="alert">{authError}</p>}
                    <div className="mt-auto pt-10">
                      <button type="button" disabled={busy} onClick={submitLogin} className={`${primaryBtn} w-full py-4 text-base`}>
                        {busy ? "Connexion…" : "Se connecter"}
                      </button>
                      <p className="mt-5 text-sm text-[var(--muted)]">
                        Pas encore de compte ?{" "}
                        <button type="button" onClick={() => { setAuthView("register"); setAuthError(""); }} className="font-bold text-[#7B00FF]">Commencer</button>
                      </p>
                      <p className="mt-4 flex items-start gap-1.5 text-xs text-[var(--muted)]">
                        <ShieldCheck size={15} className="shrink-0 mt-px text-[#7B00FF]" />
                        Ton compte est reconnu par ton compte Meta AI, donc aucun mot de passe à saisir ni à retenir.
                      </p>
                    </div>
                  </>
                )}
              </div>
            )}
          </main>
        ) : (
          <>
            <main className="px-5 pt-5 pb-36">
              {loadError && !bank ? (
                <div className="anim-rise mt-16 text-center space-y-4">
                  <span className="mx-auto w-16 h-16 rounded-full bg-[var(--surface2)] text-[#7B00FF] flex items-center justify-center"><Lock size={28} /></span>
                  <h1 className="text-xl font-bold">Ton compte malikbank</h1>
                  <p className="text-[var(--muted)] text-sm [overflow-wrap:anywhere]">{loadError}</p>
                  <button type="button" onClick={load} className={`${primaryBtn} w-full`}>Réessayer</button>
                  <button type="button" onClick={() => setLoggedIn(false)} className="text-sm font-bold text-[#7B00FF]">Retour</button>
                </div>
              ) : !bank ? (
                <div className="mt-24 text-center space-y-3" aria-live="polite">
                  <div className="mx-auto w-12 h-12 rounded-full border-4 border-[var(--line)] border-t-[#7B00FF] animate-spin" />
                  <p className="text-[var(--muted)] text-sm">Chargement de ton compte…</p>
                </div>
              ) : tab === "accueil" ? (
                <div className="anim-rise">
                  <header className="flex items-center gap-3">
                    <span className="relative w-12 h-12 shrink-0 rounded-full p-[2.5px] bg-gradient-to-br from-[#7B00FF] via-pink-500 to-amber-400">
                      <span className="w-full h-full rounded-full bg-gradient-to-br from-[#2A1B4D] to-[#7B00FF] text-white flex items-center justify-center text-lg font-extrabold">{avatarLetter}</span>
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-[var(--muted)] leading-tight">Bienvenue</p>
                      <h1 className="text-[1.05rem] font-extrabold leading-tight [overflow-wrap:anywhere]">{firstName}</h1>
                    </div>
                    <button type="button" aria-label="Rechercher une opération" onClick={() => setSearchOpen(!searchOpen)} className="w-11 h-11 shrink-0 rounded-full border border-[var(--line)] bg-[var(--surface)] flex items-center justify-center"><Search size={20} /></button>
                    <button type="button" aria-label="Notifications" onClick={() => setSheet("notifs")} className="relative w-11 h-11 shrink-0 rounded-full border border-[var(--line)] bg-[var(--surface)] flex items-center justify-center">
                      <Bell size={20} />
                      <span className="absolute top-2.5 right-3 w-2.5 h-2.5 rounded-full bg-pink-500 ring-2 ring-[var(--surface)]" />
                    </button>
                  </header>

                  {searchOpen && (
                    <input autoFocus className={`${inputCls} mt-4`} placeholder="Rechercher une opération…" value={query} onChange={(e) => setQuery(e.target.value)} />
                  )}

                  <section className="mt-8 text-center">
                    {panel === 0 && (
                      <div className="anim-pop">
                        <p className="font-semibold">Compte principal</p>
                        <button type="button" onClick={() => setSheet("details")} className="mt-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-7 py-1.5 text-sm text-[var(--muted)] font-medium">Détails</button>[STRIPPED 7542 bytes]                      ))}
                    </div>
                  </div>
                </div>
              ) : tab === "experiences" && expView === "deals" ? (
                <div className="anim-rise">
                  <section className="relative -mx-5 -mt-5 px-5 pt-5 pb-16 text-white overflow-hidden"
                    style={{ background: "linear-gradient(180deg,#4C1D95 0%,#2A1454 55%,#14101F 100%)" }}>
                    <div className="relative flex items-center gap-3">
                      <button type="button" aria-label="Retour" onClick={() => setExpView(null)} className="w-10 h-10 rounded-full bg-white text-black flex items-center justify-center"><ArrowLeft size={19} /></button>
                      <span className="flex-1" />
                      <button type="button" aria-label="Rechercher" onClick={() => { setTab("accueil"); setExpView(null); setSearchOpen(true); }} className="w-10 h-10 rounded-full bg-white text-black flex items-center justify-center"><Search size={19} /></button>
                    </div>
                    <div className="relative mt-8 flex flex-wrap gap-2" aria-hidden>
                      {["-70%", "-20%", "-50%", "-50%"].map((b, i) => (
                        <span key={i} className={`rounded-xl bg-[#7B00FF] font-extrabold px-2.5 py-1 shadow-lg ${i === 0 ? "text-2xl rotate-[-4deg]" : "text-xs rotate-3 self-start"}`}>{b}</span>
                      ))}
                    </div>
                    <h1 className="relative mt-5 text-4xl font-extrabold leading-none">Simple<span className="text-[#C084FC]">.</span></h1>
                    <span className="relative inline-block mt-1.5 rounded-lg bg-white text-black font-extrabold px-2.5 py-0.5 rotate-[-1deg]">Deals</span>
                    <p className="relative mt-3 text-sm text-white/90">Des avantages exclusifs. Toute l'année.</p>
                  </section>

                  <div className="relative -mt-10 rounded-t-[2rem] bg-[var(--bg)] pt-4">
                    <button type="button" onClick={() => openExp(EXPERIENCES.find((e) => e.id === "beaute")!)}
                      className="w-full text-left rounded-[1.6rem] text-white p-5 relative overflow-hidden active:scale-[.98] transition"
                      style={{ background: "linear-gradient(120deg,#9D4E5A,#E8B4A0 70%,#F6D5C3)" }}>
                      <Sparkles className="absolute right-4 top-4 opacity-60" size={44} aria-hidden />
                      <span className="absolute right-4 bottom-4 rounded-full bg-rose-500 text-xs font-extrabold px-2 py-1">-10%</span>
                      <b className="relative block drop-shadow">Beauté & soins</b>
                      <span className="relative mt-6 inline-flex items-center gap-1.5 rounded-full bg-black/45 text-xs font-semibold px-3 py-1.5">
                        <span className="flex -space-x-1"><span className="w-3.5 h-3.5 rounded-full bg-red-500" /><span className="w-3.5 h-3.5 rounded-full bg-amber-400/90" /></span>
                        Avantage 【entity-Mastercard¦canonical_name=Mastercard】
                      </span>
                    </button>
                    <div className="mt-3 flex justify-center gap-1.5" aria-hidden>
                      <span className="h-2 w-5 rounded-full bg-[#7B00FF]" /><span className="h-2 w-2 rounded-full bg-[var(--line)]" /><span className="h-2 w-2 rounded-full bg-[var(--line)]" />
                    </div>

                    <div className="mt-4 flex gap-2 overflow-x-auto no-scrollbar -mx-5 px-5 pb-1">
                      {["Tout", "Culture & Loisirs", "Restauration", "Shopping"].map((c) => (
                        <button key={c} type="button" onClick={() => setDealCat(c)}
                          className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${dealCat === c ? "bg-[#7B00FF] text-white" : "bg-[var(--surface)] border border-[var(--line)] text-[var(--muted)]"}`}>
                          {c}
                        </button>
                      ))}
                    </div>

                    <div className="mt-4 space-y-3">
                      {EXPERIENCES.filter((e) => e.section === "Simple Deals" && (dealCat === "Tout" || e.cat === dealCat)).map((e) => (
                        <button key={e.id} type="button" onClick={() => openExp(e)}
                          className="w-full text-left rounded-[1.6rem] bg-[var(--surface)] border border-[var(--line)] overflow-hidden active:scale-[.98] transition">
                          <span className="relative flex h-28 items-center justify-center text-white"
                            style={{ background: e.id === "sushi" || e.id === "resto" ? "linear-gradient(120deg,#111827,#374151)" : e.id === "cine" ? "linear-gradient(120deg,#312E81,#7B00FF)" : e.id === "sport" ? "linear-gradient(120deg,#065F46,#10B981)" : "linear-gradient(120deg,#7B00FF,#C084FC)" }}>
                            <span className="scale-[1.8] opacity-90">{e.icon}</span>
                            <span className="absolute right-3 top-3 rounded-full bg-[#7B00FF] text-xs font-extrabold px-2.5 py-1">{e.badge}</span>
                            <b className="absolute left-4 bottom-3 drop-shadow">{e.title}</b>
                          </span>
                          <span className="flex items-center gap-3 px-4 py-3">
                            <span className="w-10 h-10 shrink-0 rounded-full bg-[#14101F] text-white flex items-center justify-center text-[9px] font-extrabold text-center leading-tight px-1">{e.title.split(" ")[0]}</span>
                            <span className="flex-1 min-w-0">
                              <b className="block text-sm [overflow-wrap:anywhere]">{e.title}</b>
                              <span className="block text-xs text-[var(--muted)]">{e.cat}</span>
                            </span>
                            <ChevronRight size={18} className="shrink-0 text-[var(--muted)]" />
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : tab === "experiences" ? (
                <div className="anim-rise">
                  {subHeader("Expériences & Lifestyle", () => setTab("accueil"))}
                  <div className="mt-5 grid grid-cols-2 gap-3 items-start">
                    <div className="space-y-3">
                      <button type="button" onClick={() => setExpView("trip")}
                        className="w-full text-left rounded-[1.4rem] text-white p-4 h-64 flex flex-col justify-end relative overflow-hidden active:scale-[.97] transition"
                        style={{ background: "linear-gradient(180deg,#D97706 0%,#92400E 55%,#2A1454 130%)" }}>
                        <Plane className="absolute right-3 top-4 opacity-50 rotate-12" size={52} aria-hidden />
                        <b className="relative">Simple Trip</b>
                        <span className="relative text-xs text-white/85 mt-0.5">Accède à une offre voyage élargie à des tarifs exclusifs</span>
                      </button>
                      <button type="button" onClick={() => setSheet("paiement")}
                        className="w-full text-left rounded-[1.4rem] text-white p-4 h-48 flex flex-col justify-end relative overflow-hidden active:scale-[.97] transition"
                        style={{ background: "linear-gradient(180deg,#0F766E 0%,#134E4A 60%,#2A1454 130%)" }}>
                        <QrCode className="absolute right-3 top-4 opacity-50" size={46} aria-hidden />
                        <b className="relative">Paiement en plusieurs fois</b>
                        <span className="relative text-xs text-white/85 mt-0.5">Plus de liberté pour tes achats.</span>
                      </button>
                      <button type="button" onClick={() => setTab("promo")}
                        className="w-full text-left rounded-[1.4rem] text-white p-4 h-36 flex flex-col justify-end relative overflow-hidden active:scale-[.97] transition"
                        style={{ background: "linear-gradient(180deg,#B45309 0%,#451A03 70%,#2A1454 130%)" }}>
                        <Ticket className="absolute right-3 top-4 opacity-50" size={42} aria-hidden />
                        <b className="relative">Mes Codes Avantages</b>
                        <span className="relative text-xs text-white/85 mt-0.5">{activePromos} codes encore actifs sur 30</span>
                      </button>
                    </div>
                    <div className="space-y-3">
                      <button type="button" onClick={() => setExpView("deals")}
                        className="w-full text-left rounded-[1.4rem] text-white p-4 h-52 flex flex-col justify-end relative overflow-hidden active:scale-[.97] transition"
                        style={{ background: "linear-gradient(180deg,#F5F3FF 0%,#C084FC 45%,#2A1454 115%)" }}>
                        <span className="absolute left-3 top-3 rounded-xl bg-[#7B00FF] font-extrabold px-2 py-1 rotate-[-4deg] shadow-lg" aria-hidden>-70%</span>
                        <ShoppingBag className="absolute right-3 top-4 opacity-60" size={46} aria-hidden />
                        <b className="relative">Simple Deals</b>
                        <span className="relative text-xs text-white/85 mt-0.5">Des avantages exclusifs. Toute l'année.</span>
                      </button>
                      <button type="button" onClick={() => setTab("cartes")}
                        className="w-full text-left rounded-[1.4rem] text-white p-4 h-48 flex flex-col justify-end relative overflow-hidden active:scale-[.97] transition"
                        style={{ background: "linear-gradient(180deg,#78716C 0%,#44403C 55%,#2A1454 130%)" }}>
                        <CreditCard className="absolute right-3 top-4 opacity-50 -rotate-6" size={48} aria-hidden />
                        <b className="relative">Cartes virtuelles</b>
                        <span className="relative text-xs text-white/85 mt-0.5">Chaque carte virtuelle pour un usage ecom spécifique.</span>
                      </button>
                      <button type="button" onClick={() => setSheet("simplepay")}
                        className="w-full text-left rounded-[1.4rem] text-white p-4 h-40 flex flex-col justify-end relative overflow-hidden active:scale-[.97] transition"
                        style={{ background: "linear-gradient(180deg,#7B00FF 0%,#4C1D95 60%,#1E0A3D 130%)" }}>
                        <ScanLine className="absolute right-3 top-4 opacity-60" size={44} aria-hidden />
                        <b className="relative">Simple Pay</b>
                        <span className="relative text-xs text-white/85 mt-0.5">Un QR code, un geste, c'est payé.</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : tab === "promo" ? (
                <div className="anim-rise">
                  {subHeader("Mes Codes Avantages", () => setTab("accueil"))}
                  <p className="text-sm text-[var(--muted)] mt-4">Bonus en dirhams, réductions Simple Deals et avantages Simple Trip. Chaque code ne fonctionne qu'une fois.</p>
                  <div className="mt-4 rounded-[2rem] bg-[var(--surface)] border border-[var(--line)] p-5">
                    <label className="block text-sm font-semibold">Ton code
                      <input className={`${inputCls} mt-2 uppercase tracking-widest font-bold text-center`} placeholder="EX : MALIK50"
                        value={promoInput} onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                        onKeyDown={(e) => { if (e.key === "Enter") void redeem(); }} />
                    </label>
                    <button type="button" disabled={busy} onClick={() => redeem()} className={`${primaryBtn} w-full mt-3`}>{busy ? "Activation…" : "Activer le code"}</button>
                    {promoMsg && (
                      <p className={`mt-3 rounded-2xl px-4 py-3 text-sm font-medium ${promoMsg.ok ? "bg-emerald-500/12 text-emerald-700" : "bg-red-500/10 text-red-600"}`}>{promoMsg.text}</p>
                    )}
                    <p className="mt-3 text-xs text-[var(--muted)] text-center">{activePromos} / 30 codes encore actifs · Solde : {fmt(bank.balanceCentimes)}</p>
                  </div>
                  <h2 className="mt-6 font-bold">Tes avantages activés</h2>
                  <div className="mt-3 space-y-2">
                    {bank.promos.filter((p) => p.used).length === 0
                      ? <p className="text-sm text-[var(--muted)]">Aucun code utilisé pour le moment.</p>
                      : bank.promos.filter((p) => p.used).map(promoRow)}
                  </div>
                </div>
              ) : (
                <div className="anim-rise">
                  <h1 className="text-2xl font-extrabold">Menu</h1>
                  <div className="mt-5 flex items-center gap-3.5 rounded-[2rem] bg-[var(--surface)] border border-[var(--line)] p-5">
                    <span className="relative w-14 h-14 shrink-0 rounded-full p-[2.5px] bg-gradient-to-br from-[#7B00FF] via-pink-500 to-amber-400">
                      <span className="w-full h-full rounded-full bg-gradient-to-br from-[#2A1B4D] to-[#7B00FF] text-white flex items-center justify-center text-xl font-extrabold">{avatarLetter}</span>
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold [overflow-wrap:anywhere]">{bank.name}</p>
                      <p className="text-xs text-[var(--muted)] [overflow-wrap:anywhere]">{bank.email} · Compte principal</p>
                      <p className="text-sm font-bold text-[#7B00FF]">{fmt(bank.balanceCentimes)}</p>
                    </div>
                  </div>                        <p className="mt-4 flex items-center justify-center gap-2.5 text-[clamp(1.85rem,8.4vw,2.6rem)] font-extrabold tracking-tight leading-none">
                          {showBalance ? fmt(bank.balanceCentimes) : "•••••• DH"}
                          <button type="button" aria-label={showBalance ? "Masquer le solde" : "Afficher le solde"} onClick={() => setShowBalance(!showBalance)} className="shrink-0 text-[var(--muted)]">
                            {showBalance ? <Eye size={24} /> : <EyeOff size={24} />}
                          </button>
                        </p>
                      </div>
                    )}
                    {panel === 1 && (
                      <div className="anim-pop">
                        <p className="font-semibold">Mes Codes Avantages</p>
                        <button type="button" onClick={() => setTab("promo")} className="mt-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-7 py-1.5 text-sm text-[var(--muted)] font-medium">Activer un code</button>
                        <p className="mt-4 text-[clamp(1.85rem,8.4vw,2.6rem)] font-extrabold tracking-tight leading-none">{activePromos} <span className="text-[var(--muted)] text-[.55em]">/ 30 actifs</span></p>
                      </div>
                    )}
                    {panel === 2 && (
                      <div className="anim-pop">
                        <p className="font-semibold">Carte virtuelle Visa</p>
                        <button type="button" onClick={() => setTab("cartes")} className="mt-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-7 py-1.5 text-sm text-[var(--muted)] font-medium">Voir la carte</button>
                        <p className="mt-4 text-[clamp(1.85rem,8.4vw,2.6rem)] font-extrabold tracking-tight leading-none">•••• 2027 <span className={`text-[.5em] ${bank.cardLocked ? "text-[var(--muted)]" : "text-emerald-600"}`}>{bank.cardLocked ? "gelée" : "active"}</span></p>
                      </div>
                    )}
                    <div className="mt-5 flex items-center justify-center gap-1.5">
                      {[0, 1, 2].map((i) => (
                        <button key={i} type="button" aria-label={`Panneau ${i + 1}`} onClick={() => setPanel(i)}
                          className={`h-2 rounded-full transition-all ${panel === i ? "w-5 bg-[#7B00FF]" : "w-2 bg-[var(--line)]"}`} />
                      ))}
                    </div>
                  </section>

                  <div className="mt-7 flex gap-2 overflow-x-auto no-scrollbar -mx-5 px-5 pb-1">
                    {[
                      { label: "Virement", icon: <ArrowUpRight size={16} />, act: () => setSheet("virement") },
                      { label: "Paiement", icon: <Receipt size={16} />, act: () => setSheet("paiement") },
                      { label: "Recharge", icon: <Smartphone size={16} />, act: () => setSheet("recharge") },
                    ].map((a) => (
                      <button key={a.label} type="button" onClick={a.act}
                        className="shrink-0 flex items-center gap-2 rounded-full bg-[var(--surface)] border border-[var(--line)] px-5 py-3 font-semibold text-sm active:scale-95 transition">
                        {a.icon}{a.label}
                      </button>
                    ))}
                    <button type="button" aria-label="Plus d'actions" onClick={() => setSheet("quick")}
                      className="shrink-0 w-12 h-12 rounded-full bg-[var(--surface)] border border-[var(--line)] flex items-center justify-center active:scale-95 transition">
                      <MoreHorizontal size={20} />
                    </button>
                  </div>

                  <div className="mt-6 flex items-center justify-between">
                    <h2 className="font-bold">Mes opérations</h2>
                    {filteredTx.length > 4 && (
                      <button type="button" onClick={() => setShowAllTx(!showAllTx)} className="text-sm font-semibold text-[#7B00FF]">{showAllTx ? "Voir moins" : "Voir plus"}</button>
                    )}
                  </div>
                  <div className="mt-3 rounded-[1.6rem] bg-[var(--surface)] border border-[var(--line)] divide-y divide-[var(--line)] overflow-hidden">
                    {visibleTx.length === 0 && <p className="text-sm text-[var(--muted)] py-5 text-center">Aucune opération trouvée.</p>}
                    {visibleTx.map((t) => opRow(t))}
                  </div>

                  <section className="mt-5 rounded-[1.6rem] text-white p-5 relative overflow-hidden"
                    style={{ background: "linear-gradient(120deg,#7B00FF 0%,#9333FF 55%,#B26BFF 100%)" }}>
                    <div className="relative z-10 max-w-[62%]">
                      <p className="text-[1.45rem] font-extrabold leading-none">Simple<span className="align-top text-sm">.</span></p>
                      <span className="inline-block mt-1 rounded-md bg-white text-[#7B00FF] text-[11px] font-extrabold px-1.5 py-px rotate-[-2deg]">Pay</span>
                      <p className="mt-2.5 text-sm text-white/90 leading-snug">Payez ou recevez de l'argent en un clic</p>
                      <button type="button" onClick={() => setSheet("simplepay")}
                        className="mt-3.5 flex items-center gap-2 rounded-full border border-white/70 px-5 py-2 text-sm font-semibold active:scale-95 transition">
                        Commencer <ArrowRight size={16} />
                      </button>
                    </div>
                    <div className="floaty absolute right-5 top-1/2 -translate-y-1/2" aria-hidden>
                      <div className="w-[74px] h-[118px] rounded-[14px] bg-gradient-to-br from-[#1E3A8A] to-[#38BDF8] border-4 border-black/25 shadow-2xl flex items-end justify-center pb-2">
                        <span className="w-8 h-1 rounded-full bg-white/70" />
                      </div>
                      <div className="mx-auto -mt-3 w-12 h-12 rounded-lg bg-teal-300/90 grid grid-cols-3 gap-[3px] p-[5px] rotate-6 shadow-lg">
                        {[1, 0, 1, 0, 1, 0, 1, 0, 1].map((on, i) => <span key={i} className={on ? "bg-[#0F3D3A] rounded-[2px]" : ""} />)}
                      </div>
                    </div>
                  </section>
                </div>
              ) : tab === "cartes" ? (
                <div className="anim-rise">
                  {subHeader("Ma Carte virtuelle", () => setTab("accueil"))}
                  <div className="mt-6 relative">
                    <KasbahCard locked={bank.cardLocked} cardInfo={cardInfo} />
                    <span className="absolute -right-5 top-6 bottom-6 w-4 rounded-r-2xl border-2 border-dashed border-[var(--line)]" aria-hidden />
                  </div>

                  <div className="mt-6 grid grid-cols-4 gap-2">
                    {[
                      { label: cardInfo ? "Masquer" : "Info", icon: <CreditCard size={21} />, act: () => setCardInfo(!cardInfo), disabled: false },
                      { label: bank.cardLocked ? "Déverrouiller" : "Verrouiller", icon: bank.cardLocked ? <Unlock size={21} /> : <Lock size={21} />, act: () => run(() => client.setCardLocked({ locked: !bank.cardLocked }), bank.cardLocked ? "Carte déverrouillée." : "Carte verrouillée ❄️"), disabled: busy },
                      { label: "Gestion", icon: <Settings size={21} />, act: () => setSheet("gestion"), disabled: false },
                      { label: "Plus", icon: <Grid2x2 size={21} />, act: () => setSheet("quick"), disabled: false },
                    ].map((a) => (
                      <button key={a.label} type="button" disabled={a.disabled} onClick={a.act}
                        className="flex flex-col items-center gap-1.5 font-medium text-xs active:scale-95 transition disabled:opacity-50">
                        <span className="w-[3.4rem] h-[3.4rem] rounded-full bg-[var(--surface)] border border-[var(--line)] flex items-center justify-center">{a.icon}</span>
                        <span className="max-w-full [overflow-wrap:anywhere] text-center leading-tight">{a.label}</span>
                      </button>
                    ))}
                  </div>

                  {cardInfo && (
                    <div className="anim-pop mt-4 rounded-3xl bg-[var(--surface)] border border-[var(--line)] p-5 space-y-2 text-sm">
                      <p className="flex justify-between gap-3"><span className="text-[var(--muted)]">Numéro virtuel</span><b>5312 8841 1000 2027</b></p>
                      <p className="flex justify-between gap-3"><span className="text-[var(--muted)]">CVV</span><b>427</b></p>
                      <p className="flex justify-between gap-3"><span className="text-[var(--muted)]">Expiration</span><b>09/28</b></p>
                      <p className="flex justify-between gap-3"><span className="text-[var(--muted)]">Statut</span><b>{bank.cardLocked ? "Gelée" : "Active"}</b></p>
                    </div>
                  )}

                  <h2 className="mt-7 font-bold">Operations</h2>
                  <div className="mt-3 rounded-[1.6rem] bg-[var(--surface)] border border-[var(--line)] overflow-hidden">
                    <p className="flex items-center justify-between px-4 pt-4 pb-1 text-sm text-[var(--muted)] capitalize">
                      {monthName}
                      <button type="button" aria-label="Filtrer les opérations" onClick={() => { setTab("accueil"); setSearchOpen(true); }} className="text-[#7B00FF] font-bold tracking-tighter">≡</button>
                    </p>
                    <div className="divide-y divide-[var(--line)]">
                      {bank.transactions.slice(0, 6).map((t) => opRow(t))}
                      {bank.transactions.length === 0 && <p className="text-sm text-[var(--muted)] py-5 text-center">Aucune opération.</p>}
                    </div>
                  </div>
                </div>
              ) : tab === "experiences" && expView === "trip" ? (
                <div className="anim-rise">
                  <section className="relative -mx-5 -mt-5 px-5 pt-5 pb-16 text-white overflow-hidden"
                    style={{ background: "linear-gradient(180deg,#B45309 0%,#92400E 45%,#451A03 100%)" }}>
                    <Plane className="absolute -right-6 top-16 opacity-20 rotate-12" size={170} aria-hidden />
                    <div className="relative flex items-center gap-3">
                      <button type="button" aria-label="Retour" onClick={() => setExpView(null)} className="w-10 h-10 rounded-full bg-white text-black flex items-center justify-center"><ArrowLeft size={19} /></button>
                      <span className="flex-1" />
                      <button type="button" aria-label="Rechercher" onClick={() => { setTab("accueil"); setExpView(null); setSearchOpen(true); }} className="w-10 h-10 rounded-full bg-white text-black flex items-center justify-center"><Search size={19} /></button>
                    </div>
                    <h1 className="relative mt-14 text-4xl font-extrabold leading-none">Simple<span className="text-[#C084FC]">.</span></h1>
                    <span className="relative inline-block mt-1.5 rounded-lg bg-white text-black font-extrabold px-2.5 py-0.5 rotate-[-1deg]">Trip</span>
                    <p className="relative mt-3 text-sm text-white/90 max-w-[17rem]">Tout ce qu'il te faut pour voyager, au même endroit.</p>
                  </section>

                  <div className="relative -mt-10 rounded-t-[2rem] bg-[var(--bg)] pt-4">
                    <button type="button" onClick={() => openExp(EXPERIENCES[0])}
                      className="w-full text-left rounded-[1.6rem] text-white p-5 relative overflow-hidden active:scale-[.98] transition"
                      style={{ background: "linear-gradient(120deg,#1F2937,#4B2E2A 60%,#7C4A2D)" }}>
                      <Hotel className="absolute -right-3 -bottom-4 opacity-25" size={110} aria-hidden />
                      <b className="relative block">Réserve ton hôtel</b>
                      <span className="relative block mt-1 text-xs text-white/85 max-w-[15rem]">+2,8 millions d'hébergements dans le monde, trouve le tien en quelques secondes.</span>
                      <span className="relative mt-3 inline-flex items-center gap-2 rounded-full bg-white text-black text-sm font-semibold px-5 py-2">Réserver <ArrowRight size={15} /></span>
                    </button>

                    <h2 className="mt-6 font-bold">Prépare ton voyage</h2>
                    <div className="mt-3 rounded-[1.6rem] bg-[var(--surface)] border border-[var(--line)] divide-y divide-[var(--line)] overflow-hidden">
                      {EXPERIENCES.filter((e) => e.section === "Simple Trip" && e.id !== "hotel").map((e) => (
                        <button key={e.id} type="button" onClick={() => (e.id === "cartesv" ? (setExpView(null), setTab("cartes")) : openExp(e))}
                          className="w-full flex items-start gap-3.5 px-4 py-4 text-left active:bg-[var(--surface2)]">
                          <span className="shrink-0 mt-0.5 text-[var(--muted)]">{e.icon}</span>
                          <span className="flex-1 min-w-0">
                            <b className="block text-sm [overflow-wrap:anywhere]">{e.title}</b>
                            <span className="block text-xs text-[var(--muted)] mt-0.5 [overflow-wrap:anywhere]">{e.sub}</span>
                          </span>
                          <ChevronRight size={18} className="shrink-0 mt-1 text-[var(--muted)]" />
                        </button>                      <span className="absolute right-7 top-7 w-6 h-6 border-r-[3px] border-t-[3px] border-white rounded-tr-xl" aria-hidden />
                      <span className="absolute left-7 bottom-12 w-6 h-6 border-l-[3px] border-b-[3px] border-white rounded-bl-xl" aria-hidden />
                      <span className="absolute right-7 bottom-12 w-6 h-6 border-r-[3px] border-b-[3px] border-white rounded-br-xl" aria-hidden />
                      <span className="scanline absolute left-8 right-8 h-[3px] rounded-full bg-amber-400 shadow-[0_0_16px_#FBBF24]" aria-hidden />
                      <span className="absolute bottom-4 text-[11px] text-white/70">Scanne un QR code</span>
                    </div>
                    <button type="button" onClick={() => setFlash(!flash)} aria-pressed={flash}
                      className={`flex flex-col items-center gap-1 text-xs font-medium transition ${flash ? "text-[#7B00FF]" : "text-[var(--muted)]"}`}>
                      <span className={`w-12 h-12 rounded-full flex items-center justify-center ${flash ? "bg-[var(--surface2)]" : "bg-[var(--surface2)]/60"}`}><Flashlight size={21} /></span>
                      {flash ? "Flash activé" : "Activer le flash"}
                    </button>
                    <button type="button" onClick={() => setToast("Choisis un QR code depuis tes photos, ou paie avec le montant ci-dessus.")}
                      className="flex items-center gap-2 rounded-full border border-[var(--line)] px-6 py-2.5 text-sm font-semibold active:scale-95 transition">
                      <Upload size={16} /> Importer
                    </button>
                    <p className="text-sm text-[var(--muted)] text-center">Solde : <b className="text-[var(--ink)]">{fmt(bank.balanceCentimes)}</b></p>
                    <button type="button" disabled={busy || !parseAmount(payAmount)}
                      onClick={async () => { if (await run(() => client.createOperation({ kind: "simplepay", label: "Simple Pay · QR code", amountCentimes: parseAmount(payAmount), direction: "debit" }), "Paiement Simple Pay confirmé ✅")) setSheet(null); }}
                      className={`${primaryBtn} w-full`}>Payer {fmt(parseAmount(payAmount) || 0)}</button>
                  </div>
                )}
              </div>
            ))}

            {sheet === "gestion" && sheetWrap("Gestion de la carte", (
              <div className="space-y-2.5">
                {([
                  ["online", "Paiements en ligne", "Achats sur internet et applications"],
                  ["contactless", "Paiement sans contact", "Jusqu'à 500 DH sans code"],
                  ["atm", "Retraits aux distributeurs", "Retraits d'espèces avec la carte"],
                ] as const).map(([key, label, sub]) => (
                  <div key={key} className="flex items-center gap-3 rounded-2xl bg-[var(--surface2)] px-4 py-3.5">
                    <span className="flex-1 min-w-0"><b className="block text-sm">{label}</b><span className="block text-xs text-[var(--muted)]">{sub}</span></span>
                    <button type="button" role="switch" aria-checked={gestion[key]} aria-label={label}
                      onClick={() => setGestion({ ...gestion, [key]: !gestion[key] })}
                      className={`shrink-0 min-w-[3.25rem] h-8 rounded-full p-1 transition ${gestion[key] ? "bg-[#7B00FF]" : "bg-[var(--line)]"}`}>
                      <span className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${gestion[key] ? "translate-x-5" : ""}`} />
                    </button>
                  </div>
                ))}
                <label className="block rounded-2xl bg-[var(--surface2)] px-4 py-3.5 text-sm">
                  <span className="flex justify-between"><b>Plafond hebdomadaire</b><b className="text-[#7B00FF]">{gestion.plafond.toLocaleString("fr-FR")} DH</b></span>
                  <input type="range" min={1000} max={20000} step={500} value={gestion.plafond}
                    onChange={(e) => setGestion({ ...gestion, plafond: Number(e.target.value) })}
                    className="w-full mt-3 accent-[#7B00FF]" aria-label="Plafond hebdomadaire en dirhams" />
                </label>
                <button type="button" onClick={() => { setSheet(null); setToast("Réglages de la carte enregistrés."); }} className={`${primaryBtn} w-full`}>Enregistrer</button>
              </div>
            ))}

            {sheet === "experience" && exp && bank && sheetWrap(exp.title, (
              <div className="space-y-4">
                <div className="flex items-center gap-3.5">
                  <span className="w-14 h-14 shrink-0 rounded-3xl bg-gradient-to-br from-[#7B00FF] to-[#9D4DFF] text-white flex items-center justify-center">{exp.icon}</span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#7B00FF] uppercase tracking-wide">{exp.section}</p>
                    <p className="text-sm text-[var(--muted)] [overflow-wrap:anywhere]">{exp.sub}</p>
                    <span className="mt-1 inline-block text-[11px] font-bold px-2 py-1 rounded-full bg-violet-500/12 text-[#7B00FF]">{exp.badge}</span>
                  </div>
                </div>
                {exp.id === "jawaz" && <p className="text-xs text-[var(--muted)]">* Le bonus de 50 DH s'active avec le code JAWAZ50 dans Mes Codes Avantages.</p>}
                <p className="text-sm text-[var(--muted)]">Solde disponible : <b className="text-[var(--ink)]">{fmt(bank.balanceCentimes)}</b></p>
                <button type="button" disabled={busy}
                  onClick={async () => {
                    if (exp.priceCentimes > 0) {
                      if (await run(() => client.createOperation({ kind: "paiement", label: exp.label, amountCentimes: exp.priceCentimes, direction: "debit" }), `${exp.title} confirmé ✅`)) setSheet(null);
                    } else if (exp.section === "Simple Deals") {
                      setSheet(null); setTab("promo");
                    } else {
                      setSheet(null); setToast(`${exp.title} : activé ✅`);
                    }
                  }}
                  className={`${primaryBtn} w-full`}>{busy ? "En cours…" : exp.action}</button>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
                  <button type="button" onClick={() => setDark(!dark)} aria-label={dark ? "Passer en Light Mode" : "Passer en Dark Mode"}
                    className={`mt-4 flex items-center gap-3 rounded-full p-1.5 pr-5 font-bold shadow-lg transition active:scale-95 ${dark ? "bg-white text-black" : "bg-[#14101F] text-white"}`}>
                    <span className={`w-10 h-10 rounded-full flex items-center justify-center ${dark ? "bg-[#14101F] text-white" : "bg-white text-[#7B00FF]"}`}>
                      {dark ? <Moon size={20} /> : <Sun size={20} />}
                    </span>
                    {dark ? "Dark Mode" : "Light Mode"}
                  </button>

                  <div className="mt-4 rounded-[2rem] bg-[var(--surface)] border border-[var(--line)] divide-y divide-[var(--line)] overflow-hidden">
                    {[
                      { label: "Mes Codes Avantages", sub: `${activePromos} codes actifs sur 30`, icon: <Ticket size={20} />, act: () => setTab("promo") },
                      { label: "Ma Carte virtuelle", sub: bank.cardLocked ? "Carte gelée" : "Carte active", icon: <CreditCard size={20} />, act: () => setTab("cartes") },
                      { label: "Simple Pay", sub: "Payer et recevoir par QR code", icon: <QrCode size={20} />, act: () => setSheet("simplepay") },
                      { label: "Expériences & Lifestyle", sub: "Simple Trip et Simple Deals", icon: <Sparkles size={20} />, act: () => { setExpView(null); setTab("experiences"); } },
                    ].map((r) => (
                      <button key={r.label} type="button" onClick={r.act} className="w-full flex items-center gap-3.5 px-5 py-4 text-left active:bg-[var(--surface2)]">
                        <span className="shrink-0 w-10 h-10 rounded-2xl bg-[var(--surface2)] text-[#7B00FF] flex items-center justify-center">{r.icon}</span>
                        <span className="flex-1 min-w-0"><b className="block text-sm">{r.label}</b><span className="block text-xs text-[var(--muted)]">{r.sub}</span></span>
                        <ChevronRight size={18} className="shrink-0 text-[var(--muted)]" />
                      </button>
                    ))}
                  </div>

                  <section className="mt-4 rounded-[2rem] bg-[var(--surface)] border border-[var(--line)] p-5">
                    <button type="button" onClick={() => setSecretOpen(!secretOpen)} className="w-full flex items-center gap-3 text-left" aria-expanded={secretOpen}>
                      <span className="shrink-0 w-10 h-10 rounded-2xl bg-[#7B00FF] text-white flex items-center justify-center"><Lock size={19} /></span>
                      <span className="flex-1 min-w-0">
                        <b className="block text-sm">Paramètres du compte · liste secrète</b>
                        <span className="block text-xs text-[var(--muted)]">Les 30 codes et leur statut (Actif / Utilisé)</span>
                      </span>
                      <ChevronRight size={18} className={`shrink-0 transition ${secretOpen ? "rotate-90" : ""}`} />
                    </button>
                    {secretOpen && (
                      <div className="anim-pop mt-4 space-y-4">
                        {([["cash", "Bonus d'argent"], ["deal", "Réductions Simple Deals"], ["trip", "Avantages Simple Trip"]] as const).map(([type, title]) => (
                          <div key={type}>
                            <h2 className="text-xs font-bold uppercase tracking-wide text-[var(--muted)] mb-2">{title}</h2>
                            <div className="space-y-2">{bank.promos.filter((p) => p.type === type && p.code !== "MALIK2027").map(promoRow)}</div>
                          </div>
                        ))}
                        <p className="text-xs text-[var(--muted)]">Touche un code actif pour le préparer dans « Mes Codes Avantages ».</p>
                      </div>
                    )}
                  </section>

                  <button type="button" onClick={() => { setLoggedIn(false); setBank(null); setAuthView("landing"); setSheet(null); setSecretOpen(false); setToast(""); }}
                    className="mt-4 w-full rounded-full bg-red-500/10 text-red-600 font-bold py-4 flex items-center justify-center gap-2 active:scale-[.98] transition">
                    <LogOut size={19} /> Se déconnecter
                  </button>
                </div>
              )}
            </main>

            {bank && (
              <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] z-40 px-4 pb-4 flex items-end gap-3" aria-label="Navigation principale">
                <div className="flex-1 grid grid-cols-4 rounded-full bg-[var(--surface)]/95 backdrop-blur border border-[var(--line)] shadow-2xl shadow-violet-900/15 px-1.5 py-1.5">
                  {([
                    ["accueil", "Accueil", <Home size={21} />],
                    ["cartes", "Cartes", <CreditCard size={21} />],
                    ["experiences", "Expériences", <LayoutGrid size={21} />],
                    ["menu", "Menu", <Grid2x2 size={21} />],
                  ] as [Tab, string, React.ReactNode][]).map(([id, label, icon]) => {
                    const active = tab === id || (id === "accueil" && tab === "promo");
                    return (
                      <button key={id} type="button" onClick={() => { setTab(id); if (id === "experiences") setExpView(null); }}
                        className={`flex flex-col items-center gap-0.5 py-1.5 rounded-full text-[10px] font-semibold transition ${active ? "bg-[var(--surface2)] text-[var(--ink)]" : "text-[var(--muted)]"}`}>
                        {icon}<span className="max-w-full truncate">{label}</span>
                      </button>
                    );
                  })}
                </div>
                <button type="button" aria-label="Nouvelle opération" onClick={() => setSheet("quick")}
                  className="shrink-0 w-14 h-14 rounded-full bg-[#7B00FF] text-white flex items-center justify-center shadow-xl shadow-violet-600/40 active:scale-90 transition">
                  <Sparkles size={26} />
                </button>
              </nav>
            )}

            {toast && (
              <div className="anim-pop fixed left-1/2 -translate-x-1/2 bottom-28 z-[60] w-[calc(100%-2.5rem)] max-w-[420px] rounded-full bg-[#14101F] text-white px-5 py-3.5 text-sm font-medium shadow-2xl flex items-center gap-2.5" role="status">
                <Check size={18} className="shrink-0 text-emerald-400" /><span className="[overflow-wrap:anywhere]">{toast}</span>
              </div>
            )}

            {sheet === "virement" && opSheet("Virement", "Bénéficiaire", "Envoyer le virement")}
            {sheet === "paiement" && opSheet("Paiement", "Commerçant / motif", "Payer")}
            {sheet === "recharge" && opSheet("Recharge mobile", "Numéro de téléphone", "Recharger")}

            {sheet === "details" && bank && sheetWrap("Détails du compte", (
              <div className="space-y-2.5 text-sm">
                {[
                  ["Titulaire", bank.name], ["E-mail d'inscription", bank.email], ["Numéro de compte", "1000 2027"],
                  ["IBAN", "MA64 0110 0000 1000 2027 00"], ["Solde actuel", fmt(bank.balanceCentimes)],
                  ["Entrées (historique)", fmt(entrees, true)], ["Sorties (historique)", `- ${fmt(sorties)}`],
                  ["Codes promo actifs", `${activePromos} / 30`],
                ].map(([k, v]) => (
                  <p key={k} className="flex justify-between gap-4 rounded-2xl bg-[var(--surface2)] px-4 py-3">
                    <span className="text-[var(--muted)]">{k}</span><b className="text-right [overflow-wrap:anywhere]">{v}</b>
                  </p>
                ))}
              </div>
            ))}

            {sheet === "notifs" && bank && sheetWrap("Notifications", (
              <div className="space-y-2.5">
                <p className="flex gap-3 rounded-2xl bg-[var(--surface2)] px-4 py-3.5 text-sm"><Gift className="shrink-0 text-[#7B00FF]" size={20} /><span>Il te reste <b>{activePromos} codes avantages</b> à activer.</span></p>
                {bank.transactions.slice(0, 3).map((t) => (
                  <p key={t.id} className="flex gap-3 rounded-2xl bg-[var(--surface2)] px-4 py-3.5 text-sm">
                    <span className="shrink-0 text-[#7B00FF]">{txIcon(t)}</span>
                    <span className="[overflow-wrap:anywhere]"><b>{t.label}</b> · {t.amountCentimes === 0 ? "activé" : fmt(t.amountCentimes, true)}<br /><span className="text-xs text-[var(--muted)]">{dateLabel(t.createdAt)}</span></span>
                  </p>
                ))}
                <button type="button" onClick={() => { setSheet(null); setTab("promo"); }} className={`${primaryBtn} w-full`}>Voir mes codes</button>
              </div>
            ))}

            {sheet === "quick" && sheetWrap("Nouvelle opération", (
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: "Virement", icon: <ArrowUpRight size={24} />, act: () => setSheet("virement") },
                  { label: "Paiement", icon: <Receipt size={24} />, act: () => setSheet("paiement") },
                  { label: "Recharge", icon: <Smartphone size={24} />, act: () => setSheet("recharge") },
                  { label: "Simple Pay", icon: <QrCode size={24} />, act: () => setSheet("simplepay") },
                  { label: "Codes Promo", icon: <Ticket size={24} />, act: () => { setSheet(null); setTab("promo"); } },
                  { label: "Expériences", icon: <Sparkles size={24} />, act: () => { setSheet(null); setExpView(null); setTab("experiences"); } },
                ].map((a) => (
                  <button key={a.label} type="button" onClick={a.act} className="rounded-3xl bg-[var(--surface2)] py-6 flex flex-col items-center gap-2 font-bold active:scale-95 transition">
                    <span className="text-[#7B00FF]">{a.icon}</span>{a.label}
                  </button>
                ))}
              </div>
            ))}

            {sheet === "simplepay" && bank && sheetWrap("Simple Pay", (
              <div>
                <div className="mx-auto w-fit grid grid-cols-2 rounded-full bg-[var(--surface2)] p-1">
                  {(["recevoir", "payer"] as const).map((t) => (
                    <button key={t} type="button" onClick={() => setPayTab(t)}
                      className={`flex items-center gap-2 rounded-full px-6 py-2.5 font-bold text-sm transition ${payTab === t ? "bg-[#14101F] text-white shadow" : "text-[var(--muted)]"}`}>
                      <ScanLine size={16} />{t === "recevoir" ? "Recevoir" : "Payer"}
                    </button>
                  ))}
                </div>
                <label className="block text-sm font-semibold mt-4">Montant (DH)
                  <input className={`${inputCls} mt-1.5 text-center text-xl font-bold`} inputMode="decimal" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
                </label>
                {payTab === "recevoir" ? (
                  <div className="mt-4 flex flex-col items-center gap-3">
                    <QrPattern seed={`malikbank-${payAmount}`} />
                    <p className="text-sm text-[var(--muted)] text-center">Montre ce QR code pour recevoir <b className="text-[var(--ink)]">{fmt(parseAmount(payAmount) || 0)}</b></p>
                    <button type="button" disabled={busy || !parseAmount(payAmount)}
                      onClick={async () => { if (await run(() => client.createOperation({ kind: "reception", label: "Simple Pay · reçu", amountCentimes: parseAmount(payAmount), direction: "credit" }), "Paiement Simple Pay reçu ✅")) setSheet(null); }}
                      className={`${primaryBtn} w-full`}>Simuler la réception</button>
                  </div>
                ) : (
                  <div className="mt-4 flex flex-col items-center gap-3">
                    <div className={`relative w-full max-w-[300px] aspect-square rounded-[1.8rem] overflow-hidden flex items-center justify-center transition ${flash ? "bg-[#3A3A48]" : "bg-[#14141F]"}`}>
                      <span className="absolute inset-7 rounded-2xl border border-white/25" aria-hidden />
                      <span className="absolute left-7 top-7 w-6 h-6 border-l-[3px] border-t-[3px] border-white rounded-tl-xl" aria-hidden />
