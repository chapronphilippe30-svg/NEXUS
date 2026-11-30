import { useEffect, useState, type FormEvent } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { Activity, ArrowRight, Bell, Blocks, Check, ChevronDown, CircleHelp, Command, Compass, LayoutDashboard, LockKeyhole, LogOut, Plus, Settings2, ShieldCheck, Sparkles, Users, X } from "lucide-react";
import { isSupabaseConfigured, supabase } from "./lib/supabase";

type Workspace = { id: string; name: string; description: string; created_at: string };

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [active, setActive] = useState<Workspace | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [workspaceName, setWorkspaceName] = useState("");
  const [description, setDescription] = useState("");
  const user: User | null = session?.user ?? null;

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) setMessage(error.message);
      setSession(data.session);
      setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!client || !user) { setWorkspaces([]); setActive(null); return; }
    let alive = true;
    const load = async () => {
      const { data, error } = await client.from("workspaces").select("id,name,description,created_at").is("deleted_at", null).order("created_at");
      if (!alive) return;
      if (error) { setMessage(error.message); return; }
      const items = (data ?? []) as Workspace[];
      setWorkspaces(items);
      setActive((current) => items.find((item) => item.id === current?.id) ?? items[0] ?? null);
    };
    void load();
    return () => { alive = false; };
  }, [user?.id]);

  async function authenticate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true); setMessage("");
    const result = register
      ? await supabase.auth.signUp({ email, password, options: { data: { display_name: displayName.trim() }, emailRedirectTo: new URL(import.meta.env.BASE_URL, window.location.origin).toString() } })
      : await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (result.error) setMessage(result.error.message);
    else if (register && !result.data.session) setMessage("Compte créé. Vérifie ta boîte mail pour confirmer ton adresse.");
  }

  async function createWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !user || !workspaceName.trim()) return;
    setBusy(true); setMessage("");
    // Vérifie la session auprès de Supabase Auth avant toute écriture.
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      setBusy(false);
      setMessage("Ta session n'est plus valide. Déconnecte-toi puis reconnecte-toi avant de créer un espace.");
      return;
    }
    const { data, error } = await supabase.from("workspaces").insert({
      name: workspaceName.trim(), description: description.trim(),
    }).select("id,name,description,created_at").single();
    setBusy(false);
    if (error) { setMessage(error.message); return; }
    const created = data as Workspace;
    setWorkspaces((items) => [...items, created]);
    setActive(created); setWorkspaceName(""); setDescription(""); setShowCreate(false);
  }

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) setMessage(error.message);
  }

  if (loading) return <main className="loading-screen"><div className="brand-mark"><Command /></div><span>Initialisation de NEXUS…</span></main>;
  if (!isSupabaseConfigured) return <SetupScreen />;

  if (!user) return (
    <main className="auth-screen">
      <div className="auth-ambient" />
      <header className="auth-top"><Brand /><span className="status"><i /> SYSTÈME EN LIGNE</span></header>
      <section className="auth-layout">
        <div className="auth-copy">
          <div className="eyebrow"><Sparkles size={14} /> PERSONAL CONTROL CENTER</div>
          <h1>Tout ton univers.<br /><span>Au même endroit.</span></h1>
          <p>NEXUS rassemble tes projets, tes outils et tes idées dans un espace de travail qui s’adapte à toi.</p>
          <div className="feature-points">
            <div><LayoutDashboard /> Des dashboards qui te ressemblent</div>
            <div><Blocks /> Des modules à composer librement</div>
            <div><ShieldCheck /> Des accès maîtrisés, jusque dans le détail</div>
          </div>
        </div>
        <form className="auth-card" onSubmit={authenticate}>
          <div className="card-kicker">TON ESPACE PERSONNEL</div>
          <h2>{register ? "Créer ton compte" : "Ravi de te revoir."}</h2>
          <p className="muted">{register ? "Quelques secondes pour rejoindre NEXUS." : "Connecte-toi pour retrouver ton espace."}</p>
          {register && <label>Nom affiché<input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Ton prénom" required /></label>}
          <label>Adresse e-mail<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nom@exemple.fr" autoComplete="email" required /></label>
          <label>Mot de passe<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="8 caractères minimum" minLength={8} autoComplete={register ? "new-password" : "current-password"} required /></label>
          {message && <div className="notice">{message}</div>}
          <button className="primary-button full" disabled={busy}>{busy ? "Patiente…" : register ? "Créer mon compte" : "Se connecter"} <ArrowRight size={17} /></button>
          <div className="auth-switch">{register ? "Tu as déjà un compte ?" : "Pas encore de compte ?"} <button type="button" onClick={() => { setRegister(!register); setMessage(""); }}>{register ? "Se connecter" : "Créer un compte"}</button></div>
          <div className="secure-note"><LockKeyhole size={13} /> Connexion sécurisée par Supabase Auth</div>
        </form>
      </section>
      <footer className="auth-footer"><span>© 2026 NEXUS</span><span>FAIT POUR ORGANISER. CONÇU POUR ÉVOLUER.</span></footer>
    </main>
  );

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <Brand />
        <div className="workspace-picker">
          <div className="workspace-avatar">{(active?.name ?? "N").slice(0, 1).toUpperCase()}</div>
          <div className="workspace-label"><strong>{active?.name ?? "Aucun espace"}</strong><small>ESPACE DE TRAVAIL</small></div><ChevronDown size={15} />
          {workspaces.length > 1 && <select aria-label="Changer d’espace" value={active?.id ?? ""} onChange={(e) => setActive(workspaces.find((w) => w.id === e.target.value) ?? null)}>{workspaces.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>}
        </div>
        <div className="nav-caption">ESPACE</div>
        <nav className="side-nav">
          <a className="active" href="#overview"><LayoutDashboard /> Vue d’ensemble</a>
          <a href="#modules"><Blocks /> Modules <small>BIENTÔT</small></a>
          <a href="#activity"><Activity /> Activité</a><a href="#members"><Users /> Membres</a>
        </nav>
        <div className="sidebar-bottom">
          <a href="#settings"><Settings2 /> Paramètres</a><a href="#help"><CircleHelp /> Centre d’aide</a>
          <div className="profile-card"><div className="user-avatar">{(user.email ?? "N").slice(0, 1).toUpperCase()}</div><div className="profile-meta"><strong>{user.user_metadata?.display_name || user.email}</strong><small>Compte NEXUS</small></div><button className="icon-button" onClick={signOut} title="Se déconnecter"><LogOut size={16} /></button></div>
        </div>
      </aside>
      <section className="main-panel">
        <header className="topbar"><div className="breadcrumb">Mon espace <span>/</span> <strong>Vue d’ensemble</strong></div><div className="top-actions"><span className="sync-state"><i /> Synchronisé</span><button className="icon-button" title="Notifications"><Bell size={17} /></button><div className="user-avatar small">{(user.email ?? "N").slice(0, 1).toUpperCase()}</div></div></header>
        <div className="page-content" id="overview">
          <div className="welcome-row"><div><div className="eyebrow"><Sparkles size={14} /> TON COCKPIT NUMÉRIQUE</div><h1>Bonjour{user.user_metadata?.display_name ? ", " + user.user_metadata.display_name : ""}.</h1><p className="muted">Prêt à reprendre là où tu en étais ?</p></div><button className="primary-button" onClick={() => setShowCreate(true)}><Plus size={17} /> Nouvel espace</button></div>
          {message && <div className="notice inline-notice"><span>{message}</span><button onClick={() => setMessage("")}><X size={15} /></button></div>}
          <div className="section-heading"><div><h2>Mes espaces de travail</h2><p>Un environnement dédié pour chaque partie de ton univers.</p></div><span className="count-pill">{workspaces.length} ESPACE{workspaces.length > 1 ? "S" : ""}</span></div>
          {workspaces.length === 0 ? (
            <div className="empty-state"><div className="empty-icon"><Compass size={25} /></div><h3>Ton espace commence ici.</h3><p>Crée ton premier espace de travail pour organiser tes dashboards et tes modules.</p><button className="primary-button" onClick={() => setShowCreate(true)}><Plus size={17} /> Créer mon premier espace</button></div>
          ) : (
            <div className="workspace-grid">{workspaces.map((w, index) => <button className={"workspace-card " + (active?.id === w.id ? "selected" : "")} key={w.id} onClick={() => setActive(w)}><div className="workspace-card-top"><div className={"workspace-tile tone-" + (index % 4)}>{w.name.slice(0, 1).toUpperCase()}</div>{active?.id === w.id && <span className="selected-check"><Check size={13} /></span>}</div><h3>{w.name}</h3><p>{w.description || "Aucune description pour le moment."}</p><div className="workspace-card-footer"><span><LayoutDashboard size={14} /> Dashboard à configurer</span><ArrowRight size={16} /></div></button>)}</div>
          )}
          <div className="next-step"><div className="next-icon"><Sparkles size={19} /></div><div><strong>La suite se construit ici.</strong><p>La base de données et les règles de permissions sont en place. La prochaine étape : donner vie aux dashboards et aux premiers modules.</p></div><span className="phase-tag">PHASE 1 · FONDATIONS</span></div>
        </div>
      </section>
      {showCreate && <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setShowCreate(false); }}><form className="modal" onSubmit={createWorkspace}><div className="modal-head"><div><div className="card-kicker">NOUVEL ENVIRONNEMENT</div><h2>Créer un espace</h2></div><button type="button" className="icon-button" onClick={() => setShowCreate(false)}><X size={18} /></button></div><label>Nom de l’espace<input autoFocus value={workspaceName} onChange={(e) => setWorkspaceName(e.target.value)} placeholder="Ex. Projets personnels" maxLength={100} required /></label><label>Description <span className="optional">OPTIONNEL</span><textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="À quoi servira cet espace ?" rows={3} /></label>{message && <div className="notice">{message}</div>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setShowCreate(false)}>Annuler</button><button className="primary-button" disabled={busy || !workspaceName.trim()}>{busy ? "Création…" : "Créer l’espace"} <ArrowRight size={16} /></button></div></form></div>}
    </main>
  );
}

function Brand() {
  return <div className="brand"><div className="brand-mark"><Command size={21} /></div><div><strong>NEXUS</strong><small>CONTROL CENTER</small></div></div>;
}

function SetupScreen() {
  return <main className="setup-screen"><div className="setup-card"><Brand /><div className="eyebrow"><Sparkles size={14} /> DERNIÈRE ÉTAPE DE CONFIGURATION</div><h1>Connectons NEXUS<br /><span>à ton projet Supabase.</span></h1><p>Le frontend est prêt. Il manque simplement les deux paramètres publics de ton projet pour activer la connexion et les espaces de travail.</p><ol><li><b>1</b> Ouvre ton projet Supabase.</li><li><b>2</b> Va dans <strong>Project Settings → API</strong>.</li><li><b>3</b> Copie l’URL du projet et la clé <strong>anon / publishable</strong>.</li><li><b>4</b> Crée un fichier <code>.env</code> à la racine en suivant <code>.env.example</code>.</li></ol><div className="warning-note"><LockKeyhole size={16} /><span>Ne partage jamais la clé <strong>service_role</strong> ou une clé secrète. NEXUS n’en a pas besoin dans le navigateur.</span></div><a className="primary-button full link-button" href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">Ouvrir Supabase <ArrowRight size={17} /></a><div className="setup-foot"><Check size={14} /> Interface, authentification et espaces de travail préparés</div></div></main>;
}