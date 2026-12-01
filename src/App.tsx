import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { Session, User } from "@supabase/supabase-js";
import type { ReactNode } from "react";
import {
  ArrowLeft, ArrowRight, Bell, Blocks, Check, ChevronDown, CircleHelp,
  Command, Compass, FolderKanban, LayoutDashboard, LockKeyhole, LogOut, Plus,
  Search, Settings2, ShieldCheck, Sparkles, Users, X, Grid2X2, Layers3, Trash2,
} from "lucide-react";
import { isSupabaseConfigured, supabase } from "./lib/supabase";

type Workspace = { id: string; name: string; description: string; owner_id: string; created_at: string };
type WorkspaceMember = { workspace_id: string; user_id: string; role_id: string | null; joined_at: string };
type WorkspaceRole = { id: string; name: string; description: string };
type Dashboard = { id: string; workspace_id: string; name: string; description: string; icon: string; is_home: boolean; created_at: string };
type ModuleItem = { id: string; slug: string; name: string; description: string; category: string; icon: string; is_native: boolean };
type InstalledItem = { id: string; module_version_id: string; display_name: string | null; module_id: string; module_name: string; slug: string };
type Widget = { id: string; dashboard_id: string; installed_module_id: string; config: Record<string, unknown>; layout: Record<string, unknown>; created_at: string };
type View = "overview" | "dashboards" | "dashboard" | "modules" | "members" | "settings";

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
  const [dashboards, setDashboards] = useState<Dashboard[]>([]);
  const [modules, setModules] = useState<ModuleItem[]>([]);
  const [installedSlugs, setInstalledSlugs] = useState<string[]>([]);
  const [installedItems, setInstalledItems] = useState<InstalledItem[]>([]);
  const [widgets, setWidgets] = useState<Widget[]>([]);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [workspaceRoles, setWorkspaceRoles] = useState<WorkspaceRole[]>([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRoleId, setInviteRoleId] = useState("");
  const [inviteLink, setInviteLink] = useState("");
  const [showAddWidget, setShowAddWidget] = useState(false);
  const [widgetModuleId, setWidgetModuleId] = useState("");
  const [editingWidgets, setEditingWidgets] = useState(false);
  const [draggedWidgetId, setDraggedWidgetId] = useState<string | null>(null);
  const [selectedDashboard, setSelectedDashboard] = useState<Dashboard | null>(null);
  const [view, setView] = useState<View>("overview");
  const [showCreateWorkspace, setShowCreateWorkspace] = useState(false);
  const [showCreateDashboard, setShowCreateDashboard] = useState(false);
  const [workspaceName, setWorkspaceName] = useState("");
  const [description, setDescription] = useState("");
  const [dashboardName, setDashboardName] = useState("");
  const [dashboardDescription, setDashboardDescription] = useState("");
  const [search, setSearch] = useState("");
  const [globalSearch, setGlobalSearch] = useState("");
  const [preferences, setPreferences] = useState<{ density: "comfortable" | "compact"; startup: "overview" | "dashboards" | "modules" }>({ density: "comfortable", startup: "overview" });
  const user: User | null = session?.user ?? null;

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    let alive = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!alive) return;
      if (error) setMessage(error.message);
      setSession(data.session);
      setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => { alive = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!client || !user) { setWorkspaces([]); setActive(null); return; }
    let alive = true;
    const load = async () => {
      const { data, error } = await client.from("workspaces").select("id,name,description,owner_id,created_at").is("deleted_at", null).order("created_at");
      if (!alive) return;
      if (error) { setMessage(error.message); return; }
      const items = (data ?? []) as Workspace[];
      setWorkspaces(items);
      setActive((current) => items.find((item) => item.id === current?.id) ?? items[0] ?? null);
    };
    void load();
    return () => { alive = false; };
  }, [user?.id]);

  useEffect(() => {
    const client = supabase;
    if (!client || !active) { setDashboards([]); setSelectedDashboard(null); return; }
    let alive = true;
    const load = async () => {
      const { data, error } = await client.from("dashboards")
        .select("id,workspace_id,name,description,icon,is_home,created_at")
        .eq("workspace_id", active.id).is("deleted_at", null).order("is_home", { ascending: false }).order("created_at");
      if (!alive) return;
      if (error) { setMessage(error.message); return; }
      const items = (data ?? []) as Dashboard[];
      setDashboards(items);
      setSelectedDashboard((current) => items.find((item) => item.id === current?.id) ?? null);
    };
    void load();
    return () => { alive = false; };
  }, [active?.id]);

  useEffect(() => {
    const client = supabase;
    if (!client || !active) { setInstalledSlugs([]); setInstalledItems([]); return; }
    let alive = true;
    const load = async () => {
      const { data: installed, error } = await client.from("installed_modules")
        .select("id,module_version_id,display_name").eq("workspace_id", active.id);
      if (!alive) return;
      if (error) { setMessage(error.message); return; }
      const versionIds = (installed ?? []).map((row) => row.module_version_id as string);
      if (!versionIds.length) { setInstalledSlugs([]); setInstalledItems([]); return; }
      const { data: versions, error: versionError } = await client.from("module_versions")
        .select("id,module_id").in("id", versionIds);
      if (!alive) return;
      if (versionError) { setMessage(versionError.message); return; }
      const versionMap = new Map((versions ?? []).map((row) => [row.id as string, row.module_id as string]));
      const mapped = (installed ?? []).flatMap((row) => {
        const moduleId = versionMap.get(row.module_version_id as string);
        const module = modules.find((item) => item.id === moduleId);
        return module ? [{ id: row.id as string, module_version_id: row.module_version_id as string,
          display_name: row.display_name as string | null, module_id: module.id, module_name: module.name, slug: module.slug }] : [];
      });
      setInstalledItems(mapped);
      setInstalledSlugs([...new Set(mapped.map((item) => item.slug))]);
    };
    void load();
    return () => { alive = false; };
  }, [active?.id, modules]);

  useEffect(() => {
    const client = supabase;
    if (!client || !user) { setModules([]); return; }
    let alive = true;
    client.from("modules").select("id,slug,name,description,category,icon,is_native").order("category").order("name")
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) setMessage(error.message);
        else setModules((data ?? []) as ModuleItem[]);
      });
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
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      setBusy(false);
      setMessage("Ta session n'est plus valide. Déconnecte-toi puis reconnecte-toi.");
      return;
    }
    const { data, error } = await supabase.from("workspaces").insert({
      name: workspaceName.trim(), description: description.trim(),
    }).select("id,name,description,owner_id,created_at").single();
    setBusy(false);
    if (error) { setMessage(error.message); return; }
    const created = data as Workspace;
    setWorkspaces((items) => [...items, created]);
    setActive(created); setWorkspaceName(""); setDescription(""); setShowCreateWorkspace(false); setView("overview");
  }

  async function createDashboard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !user || !active || !dashboardName.trim()) return;
    setBusy(true); setMessage("");
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      setBusy(false); setMessage("Ta session a expiré. Reconnecte-toi avant de créer un dashboard."); return;
    }
    const { data, error } = await supabase.rpc("create_dashboard", {
      p_workspace_id: active.id,
      p_name: dashboardName.trim(),
      p_description: dashboardDescription.trim(),
      p_is_home: dashboards.length === 0,
    });
    setBusy(false);
    if (error) { setMessage(error.message); return; }
    const created = (Array.isArray(data) ? data[0] : data) as Dashboard | null;
    if (!created) { setMessage("Supabase n'a pas retourné le dashboard créé."); return; }
    setDashboards((items) => [...items, created]);
    setSelectedDashboard(created); setDashboardName(""); setDashboardDescription("");
    setShowCreateDashboard(false); setView("dashboard");
  }

  async function installModule(item: ModuleItem) {
    if (!supabase || !user || !active) { setMessage("Sélectionne un espace de travail avant d'installer un module."); return; }
    if (installedSlugs.includes(item.slug)) return;
    setBusy(true); setMessage("");
    const { data: versions, error: versionError } = await supabase.from("module_versions")
      .select("id").eq("module_id", item.id).eq("validation_status", "validated").order("created_at", { ascending: false }).limit(1);
    if (versionError || !versions?.length) {
      setBusy(false); setMessage(versionError?.message ?? "Aucune version validée n'est disponible pour ce module."); return;
    }
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      setBusy(false); setMessage("Ta session a expiré. Reconnecte-toi avant d'installer un module."); return;
    }
    const { error } = await supabase.from("installed_modules").insert({
      workspace_id: active.id, module_version_id: versions[0].id,
      installed_by: authData.user.id, display_name: item.name, config: {},
    });
    setBusy(false);
    if (error) { setMessage(error.message); return; }
    setInstalledSlugs((items) => [...items, item.slug]);
  }

  useEffect(() => {
    if (!supabase || !user) return;
    let alive = true;
    supabase.from("user_preferences").select("preferences").eq("user_id", user.id).maybeSingle()
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) { setMessage(error.message); return; }
        if (data?.preferences) { const saved = { ...preferences, ...(data.preferences as Partial<typeof preferences>) }; setPreferences(saved); setView(saved.startup); }
      });
    return () => { alive = false; };
  }, [user?.id]);

  async function updatePreferences(patch: Partial<typeof preferences>) {
    if (!supabase || !user) return;
    const next = { ...preferences, ...patch };
    setPreferences(next);
    const { error } = await supabase.from("user_preferences").upsert({
      user_id: user.id, preferences: next, updated_at: new Date().toISOString(),
    });
    if (error) setMessage(error.message);
  }

  useEffect(() => {
    const client = supabase;
    if (!client || !active) { setMembers([]); setWorkspaceRoles([]); return; }
    let alive = true;
    Promise.all([
      client.from("workspace_members").select("workspace_id,user_id,role_id,joined_at").eq("workspace_id", active.id),
      client.from("roles").select("id,name,description").eq("workspace_id", active.id).order("name"),
    ]).then(([memberResult, roleResult]) => {
      if (!alive) return;
      if (memberResult.error) setMessage(memberResult.error.message);
      else setMembers((memberResult.data ?? []) as WorkspaceMember[]);
      if (roleResult.error) setMessage(roleResult.error.message);
      else {
        const roles = (roleResult.data ?? []) as WorkspaceRole[];
        setWorkspaceRoles(roles);
        setInviteRoleId((current) => current || roles.find((role) => role.name === "Membre")?.id || "");
      }
    });
    return () => { alive = false; };
  }, [active?.id]);

  useEffect(() => {
    if (!supabase || !user) return;
    const token = new URLSearchParams(window.location.search).get("invite");
    if (!token) return;
    let alive = true;
    supabase.rpc("accept_workspace_invitation", { p_token: token }).then(async ({ data, error }) => {
      if (!alive) return;
      if (error) { setMessage(error.message); return; }
      window.history.replaceState({}, "", window.location.pathname);
      const { data: workspacesData, error: workspaceError } = await supabase!.from("workspaces")
        .select("id,name,description,owner_id,created_at").is("deleted_at", null).order("created_at");
      if (workspaceError) { setMessage(workspaceError.message); return; }
      const items = (workspacesData ?? []) as Workspace[];
      setWorkspaces(items);
      const joined = items.find((item) => item.id === data);
      if (joined) setActive(joined);
      setView("overview");
      setMessage("Invitation acceptée. Bienvenue dans l’espace de travail !");
    });
    return () => { alive = false; };
  }, [user?.id]);

  async function createInvitation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !active || !inviteEmail.trim()) return;
    setBusy(true); setMessage(""); setInviteLink("");
    const { data, error } = await supabase.rpc("create_workspace_invitation", {
      p_workspace_id: active.id, p_email: inviteEmail.trim(), p_role_id: inviteRoleId || null,
    });
    setBusy(false);
    if (error) { setMessage(error.message); return; }
    const link = new URL(import.meta.env.BASE_URL, window.location.origin);
    link.searchParams.set("invite", data as string);
    setInviteLink(link.toString());
    setInviteEmail("");
  }

  useEffect(() => {
    const client = supabase;
    if (!client || !selectedDashboard) { setWidgets([]); return; }
    let alive = true;
    client.from("dashboard_widgets").select("id,dashboard_id,installed_module_id,config,layout,created_at")
      .eq("dashboard_id", selectedDashboard.id).order("created_at")
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) setMessage(error.message);
        else setWidgets(((data ?? []) as Widget[]).sort((a, b) => Number(a.layout.y ?? 0) - Number(b.layout.y ?? 0) || Number(a.layout.x ?? 0) - Number(b.layout.x ?? 0)));
      });
    return () => { alive = false; };
  }, [selectedDashboard?.id]);

  async function addWidget(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !active || !selectedDashboard || !widgetModuleId) return;
    setBusy(true); setMessage("");
    const installed = installedItems.find((item) => item.id === widgetModuleId);
    if (!installed) { setBusy(false); setMessage("Ce module n'est plus installé dans cet espace."); return; }
    const { data, error } = await supabase.from("dashboard_widgets").insert({
      workspace_id: active.id, dashboard_id: selectedDashboard.id,
      installed_module_id: installed.id,
      config: { title: installed.display_name || installed.module_name },
      layout: { x: 0, y: widgets.length * 2, w: 6, h: 2 },
    }).select("id,dashboard_id,installed_module_id,config,layout,created_at").single();
    setBusy(false);
    if (error) { setMessage(error.message); return; }
    setWidgets((items) => [...items, data as Widget]);
    setWidgetModuleId(""); setShowAddWidget(false);
  }

  async function removeWidget(widgetId: string) {
    if (!supabase) return;
    setBusy(true); setMessage("");
    const { error } = await supabase.from("dashboard_widgets").delete().eq("id", widgetId);
    setBusy(false);
    if (error) { setMessage(error.message); return; }
    setWidgets((items) => items.filter((item) => item.id !== widgetId));
  }

  async function toggleWidgetSize(widget: Widget) {
    if (!supabase) return;
    const nextWidth = Number(widget.layout.w ?? 6) >= 12 ? 6 : 12;
    const nextLayout = { ...widget.layout, w: nextWidth, h: 2 };
    setBusy(true); setMessage("");
    const { error } = await supabase.from("dashboard_widgets").update({ layout: nextLayout }).eq("id", widget.id);
    setBusy(false);
    if (error) { setMessage("Impossible de modifier la taille : " + error.message); return; }
    setWidgets((items) => items.map((item) => item.id === widget.id ? { ...item, layout: nextLayout } : item));
  }

  async function moveWidget(targetId: string) {
    const client = supabase;
    if (!client || !draggedWidgetId || draggedWidgetId === targetId) return;
    const reordered = [...widgets];
    const from = reordered.findIndex((item) => item.id === draggedWidgetId);
    const to = reordered.findIndex((item) => item.id === targetId);
    if (from < 0 || to < 0) return;
    const [moved] = reordered.splice(from, 1);
    reordered.splice(to, 0, moved);
    setWidgets(reordered);
    setDraggedWidgetId(null);
    setBusy(true); setMessage("");
    const results = await Promise.all(reordered.map((item, index) => client.from("dashboard_widgets")
      .update({ layout: { ...item.layout, x: Number(item.layout.w ?? 6) >= 12 ? 0 : (index % 2) * 6, y: index * 2, w: Number(item.layout.w ?? 6), h: Number(item.layout.h ?? 2) } })
      .eq("id", item.id)));
    const failed = results.find((result) => result.error);
    setBusy(false);
    if (failed?.error) {
      setMessage("Le nouvel ordre n'a pas pu être enregistré : " + failed.error.message);
      return;
    }
  }

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) setMessage(error.message);
  }

  const globalResults = useMemo(() => {
    const query = globalSearch.trim().toLowerCase();
    if (!query) return [];
    return [
      ...workspaces.filter((item) => item.name.toLowerCase().includes(query)).map((item) => ({ id: item.id, label: item.name, kind: "Espace" })),
      ...dashboards.filter((item) => item.name.toLowerCase().includes(query)).map((item) => ({ id: item.id, label: item.name, kind: "Dashboard" })),
      ...modules.filter((item) => (item.name + " " + item.description).toLowerCase().includes(query)).map((item) => ({ id: item.id, label: item.name, kind: "Module" })),
    ].slice(0, 8);
  }, [globalSearch, workspaces, dashboards, modules]);

  const filteredModules = useMemo(() => modules.filter((item) =>
    (item.name + " " + item.description + " " + item.category).toLowerCase().includes(search.toLowerCase())
  ), [modules, search]);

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

  const title = view === "dashboard" ? selectedDashboard?.name ?? "Dashboard" :
    view === "dashboards" ? "Dashboards" : view === "modules" ? "Catalogue des modules" :
    view === "members" ? "Membres" : view === "settings" ? "Paramètres" : "Vue d’ensemble";

  return (
    <main className={preferences.density === "compact" ? "app-shell density-compact" : "app-shell"}>
      <aside className="sidebar">
        <Brand />
        <div className="workspace-picker">
          <div className="workspace-avatar">{(active?.name ?? "N").slice(0, 1).toUpperCase()}</div>
          <div className="workspace-label"><strong>{active?.name ?? "Aucun espace"}</strong><small>ESPACE DE TRAVAIL</small></div><ChevronDown size={15} />
          <select aria-label="Changer d’espace" value={active?.id ?? ""} onChange={(e) => { setActive(workspaces.find((w) => w.id === e.target.value) ?? null); setView("overview"); }} disabled={!workspaces.length}>
            {!workspaces.length && <option value="">Aucun espace</option>}
            {workspaces.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
        </div>
        <div className="nav-caption">ESPACE DE TRAVAIL</div>
        <nav className="side-nav">
          <button className={view === "overview" ? "active" : ""} onClick={() => setView("overview")}><Compass /> Vue d’ensemble</button>
          <button className={view === "dashboards" || view === "dashboard" ? "active" : ""} onClick={() => setView("dashboards")}><LayoutDashboard /> Dashboards <span className="nav-count">{dashboards.length}</span></button>
          <button className={view === "modules" ? "active" : ""} onClick={() => setView("modules")}><Blocks /> Modules</button>
          <button className={view === "members" ? "active" : ""} onClick={() => setView("members")}><Users /> Membres</button>
        </nav>
        <div className="sidebar-bottom">
          <button className={view === "settings" ? "active" : ""} onClick={() => setView("settings")}><Settings2 /> Paramètres</button>
          <a href="mailto:support@nexus.local"><CircleHelp /> Centre d’aide</a>
          <div className="profile-card"><div className="user-avatar">{(user.email ?? "N").slice(0, 1).toUpperCase()}</div><div className="profile-meta"><strong>{user.user_metadata?.display_name || user.email}</strong><small>COMPTE NEXUS</small></div><button className="icon-button" onClick={signOut} title="Se déconnecter"><LogOut size={16} /></button></div>
        </div>
      </aside>

      <section className="main-panel">
        <header className="topbar">
          <div className="breadcrumb">NEXUS <span>/</span> <strong>{title}</strong></div>
          <div className="top-actions"><div className="global-search"><Search size={15}/><input value={globalSearch} onChange={(event) => setGlobalSearch(event.target.value)} placeholder="Recherche globale…" aria-label="Recherche globale"/>{globalSearch.trim() && <div className="global-search-results">{globalResults.length === 0 ? <p>Aucun résultat</p> : globalResults.map((result) => <button key={result.kind + result.id} type="button" onClick={() => { if (result.kind === "Espace") { const item = workspaces.find((entry) => entry.id === result.id); if (item) setActive(item); setView("overview"); } else if (result.kind === "Dashboard") { const item = dashboards.find((entry) => entry.id === result.id); if (item) { setSelectedDashboard(item); setView("dashboard"); } } else { setView("modules"); setSearch(result.label); } setGlobalSearch(""); }}><span>{result.label}</span><small>{result.kind}</small></button>)}</div>}</div><span className="sync-state"><i /> Connecté</span><button className="icon-button" title="Notifications"><Bell size={17} /></button><div className="user-avatar small">{(user.email ?? "N").slice(0, 1).toUpperCase()}</div></div>
        </header>
        <div className="page-content">
          {message && <div className="notice inline-notice"><span>{message}</span><button onClick={() => setMessage("")}><X size={15} /></button></div>}

          {view === "overview" && <>
            <div className="welcome-row">
              <div><div className="eyebrow"><Sparkles size={14} /> TON COCKPIT NUMÉRIQUE</div><h1>Bonjour{user.user_metadata?.display_name ? ", " + user.user_metadata.display_name : ""}.</h1><p className="muted">Voici ce qui se passe dans ton univers NEXUS.</p></div>
              <button className="primary-button" onClick={() => setShowCreateWorkspace(true)}><Plus size={17} /> Nouvel espace</button>
            </div>
            <div className="overview-stats">
              <StatCard icon={<FolderKanban />} label="Espaces de travail" value={workspaces.length.toString()} detail="Tes environnements" />
              <StatCard icon={<LayoutDashboard />} label="Dashboards" value={dashboards.length.toString()} detail={active ? "Dans l’espace sélectionné" : "Aucun espace sélectionné"} />
              <StatCard icon={<Blocks />} label="Modules disponibles" value={modules.length.toString()} detail="Dans le catalogue NEXUS" />
            </div>
            <div className="section-heading"><div><h2>Mes espaces de travail</h2><p>Un environnement dédié pour chaque partie de ton univers.</p></div><span className="count-pill">{workspaces.length} ESPACE{workspaces.length > 1 ? "S" : ""}</span></div>
            {workspaces.length === 0 ? <div className="empty-state"><div className="empty-icon"><Compass size={25} /></div><h3>Ton espace commence ici.</h3><p>Crée ton premier espace pour commencer à construire tes dashboards et installer tes modules.</p><button className="primary-button" onClick={() => setShowCreateWorkspace(true)}><Plus size={17} /> Créer mon premier espace</button></div> :
              <div className="workspace-grid">{workspaces.map((w, index) => <button className={"workspace-card " + (active?.id === w.id ? "selected" : "")} key={w.id} onClick={() => { setActive(w); setView("dashboards"); }}><div className="workspace-card-top"><div className={"workspace-tile tone-" + (index % 4)}>{w.name.slice(0, 1).toUpperCase()}</div>{active?.id === w.id && <span className="selected-check"><Check size={13} /></span>}</div><h3>{w.name}</h3><p>{w.description || "Aucune description pour le moment."}</p><div className="workspace-card-footer"><span><LayoutDashboard size={14} /> Ouvrir cet espace</span><ArrowRight size={16} /></div></button>)}</div>}
            <div className="next-step"><div className="next-icon"><Sparkles size={19} /></div><div><strong>Ton espace de contrôle est prêt à évoluer.</strong><p>Crée tes dashboards, explore le catalogue de modules et organise ton environnement depuis une seule interface.</p></div><span className="phase-tag">NEXUS · 0.2</span></div>
          </>}

          {view === "dashboards" && <>
            <div className="page-title-row"><div><div className="eyebrow"><Grid2X2 size={14} /> ORGANISATION VISUELLE</div><h1>Dashboards</h1><p className="muted">{active ? "Les tableaux de bord de " + active.name : "Sélectionne un espace de travail."}</p></div><button className="primary-button" disabled={!active} onClick={() => setShowCreateDashboard(true)}><Plus size={17} /> Nouveau dashboard</button></div>
            {!active ? <EmptyPanel title="Aucun espace sélectionné" detail="Crée ou sélectionne un espace de travail pour y ajouter des dashboards." /> :
              dashboards.length === 0 ? <EmptyPanel title="Ton premier dashboard t’attend." detail="Crée un tableau de bord pour commencer à organiser tes informations et tes futurs modules." action="Créer mon premier dashboard" onAction={() => setShowCreateDashboard(true)} /> :
              <div className="dashboard-grid">{dashboards.map((d) => <button className="dashboard-card" key={d.id} onClick={() => { setSelectedDashboard(d); setView("dashboard"); }}><div className="dashboard-card-icon"><LayoutDashboard /></div><div className="dashboard-card-content"><div className="dashboard-card-heading"><h3>{d.name}</h3>{d.is_home && <span className="home-tag">PRINCIPAL</span>}</div><p>{d.description || "Aucune description"}</p><small>Créé le {new Date(d.created_at).toLocaleDateString("fr-FR")}</small></div><ArrowRight className="dashboard-arrow" size={18} /></button>)}</div>}
          </>}

          {view === "dashboard" && selectedDashboard && <>
            <button className="back-link" onClick={() => setView("dashboards")}><ArrowLeft size={15} /> Tous les dashboards</button>
            <div className="page-title-row dashboard-title-row"><div><div className="eyebrow"><LayoutDashboard size={14} /> TABLEAU DE BORD</div><h1>{selectedDashboard.name}</h1><p className="muted">{selectedDashboard.description || "Personnalise cet espace avec tes modules et widgets."}</p></div><button className="secondary-button" onClick={() => setView("modules")}><Blocks size={16} /> Explorer les modules</button></div>
            <div className="dashboard-toolbar">
              <div><strong>{widgets.length} widget{widgets.length > 1 ? "s" : ""}</strong><span> · {editingWidgets ? "Mode organisation activé · Glisse les cartes pour les réordonner" : "Enregistrés dans cet espace"}</span></div>
              <div className="dashboard-toolbar-actions"><button className="secondary-button compact" type="button" onClick={() => setEditingWidgets((value) => !value)}><Settings2 size={14}/>{editingWidgets ? "Terminer" : "Organiser"}</button><button className="primary-button" disabled={!installedItems.length || busy} onClick={() => setShowAddWidget(true)}><Plus size={16} /> Ajouter un widget</button></div>
            </div>
            {widgets.length === 0 ? <div className="dashboard-canvas">
              <div className="canvas-empty-icon"><Layers3 size={27} /></div><h2>Ton dashboard est prêt.</h2><p>Installe d’abord un module, puis ajoute-le ici sous forme de widget. Tu pourras ensuite organiser ton espace.</p>
              <button className="primary-button" onClick={() => setView("modules")}><Blocks size={16} /> Explorer les modules</button>
            </div> : <div className="widget-grid">{widgets.map((widget) => {
              const installed = installedItems.find((item) => item.id === widget.installed_module_id);
              return <article className={`widget-card ${Number(widget.layout.w ?? 6) >= 12 ? "widget-wide" : ""} ${editingWidgets ? "widget-editing" : ""} ${draggedWidgetId === widget.id ? "widget-dragging" : ""}`} key={widget.id} draggable={editingWidgets} onDragStart={() => setDraggedWidgetId(widget.id)} onDragEnd={() => setDraggedWidgetId(null)} onDragOver={(event) => { if (editingWidgets) event.preventDefault(); }} onDrop={(event) => { event.preventDefault(); if (editingWidgets) void moveWidget(widget.id); }}>
                <div className="widget-card-head"><div className="module-icon"><Blocks size={18}/></div><div className="widget-card-title"><strong>{String(widget.config.title ?? installed?.display_name ?? installed?.module_name ?? "Module")}</strong><small>{installed?.module_name ?? "Module installé"}{editingWidgets ? " · Déplacer par glisser-déposer" : ""}</small></div>{editingWidgets && <><button className="icon-button" type="button" title={Number(widget.layout.w ?? 6) >= 12 ? "Réduire la largeur" : "Élargir le widget"} disabled={busy} onClick={() => void toggleWidgetSize(widget)}>{Number(widget.layout.w ?? 6) >= 12 ? "½" : "↔"}</button><button className="icon-button danger-icon" title="Retirer du dashboard" disabled={busy} onClick={() => void removeWidget(widget.id)}><Trash2 size={16}/></button></>}</div>
                {installed?.slug === "notes"
                  ? <NotesWidget installedModuleId={widget.installed_module_id} workspaceId={active!.id} userId={user.id}/>
                  : installed?.slug === "tasks"
                    ? <TasksWidget installedModuleId={widget.installed_module_id} workspaceId={active!.id} userId={user.id}/>
                    : installed?.slug === "calendar"
                      ? <CalendarWidget installedModuleId={widget.installed_module_id} workspaceId={active!.id} userId={user.id}/>
                      : installed?.slug === "weather"
                        ? <WeatherWidget installedModuleId={widget.installed_module_id}/>
                        : <div className="widget-placeholder"><Layers3 size={20}/><span>Interface métier à venir</span></div>}
              </article>;
            })}</div>}
            <div className="dashboard-meta"><span>VERSION {selectedDashboard ? "1" : "—"}</span><span>ENREGISTRÉ DANS SUPABASE</span></div>
          </>}

          {view === "modules" && <>
            <div className="page-title-row"><div><div className="eyebrow"><Blocks size={14} /> EXTENSIONS NATIVES</div><h1>Catalogue des modules</h1><p className="muted">Les briques fonctionnelles qui feront évoluer tes espaces.</p></div></div>
            <div className="catalog-toolbar"><div className="search-field"><Search size={16} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher un module…" /></div><span className="count-pill">{filteredModules.length} MODULE{filteredModules.length > 1 ? "S" : ""}</span></div>
            {filteredModules.length === 0 ? <EmptyPanel title="Aucun module trouvé" detail="Essaie un autre terme de recherche." /> :
              <div className="module-grid">{filteredModules.map((m) => <article className="module-card" key={m.id}><div className="module-icon"><Blocks size={20} /></div><div className="module-card-top"><span className="module-category">{m.category}</span>{m.is_native && <span className="native-tag">NATIF</span>}</div><h3>{m.name}</h3><p>{m.description}</p><div className="module-card-footer"><span>Catalogue NEXUS</span>{installedSlugs.includes(m.slug) ? <span className="installed-tag"><Check size={11} /> INSTALLÉ</span> : <button className="install-button" disabled={!active || busy} onClick={() => void installModule(m)}>{busy ? "…" : "Installer"} <Plus size={12} /></button>}</div></article>)}</div>}
          </>}

          {view === "members" && <><div className="page-title-row"><div><div className="eyebrow"><Users size={14} /> COLLABORATION</div><h1>Membres</h1><p className="muted">Les personnes qui collaborent dans cet espace.</p></div></div>
            <div className="members-layout"><section className="settings-card"><div className="section-heading"><div><h2>Membres de l’espace</h2><p>{members.length} membre{members.length > 1 ? "s" : ""} enregistré{members.length > 1 ? "s" : ""}</p></div></div>{active && !members.some((member) => member.user_id === active.owner_id) && <div className="settings-row member-row" key="workspace-owner"><div><strong>Propriétaire de l’espace</strong><p className="mono">{active.owner_id}</p></div><span className="settings-status">Propriétaire</span></div>}{members.length === 0 && !active ? <p className="notes-empty">Aucun membre supplémentaire pour le moment.</p> : members.map((member) => <div className="settings-row member-row" key={member.user_id}><div><strong>{member.user_id === user.id ? "Toi" : "Membre"}</strong><p className="mono">{member.user_id}</p></div><span className="settings-status">{workspaceRoles.find((role) => role.id === member.role_id)?.name ?? "Membre"}</span></div>)}</section>
            <section className="settings-card"><div className="section-heading"><div><h2>Inviter une personne</h2><p>Crée un lien sécurisé à transmettre à la personne invitée.</p></div></div><form className="invite-form" onSubmit={createInvitation}><label>Adresse e-mail<input type="email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} placeholder="nom@exemple.fr" required/></label><label>Rôle<select value={inviteRoleId} onChange={(event) => setInviteRoleId(event.target.value)}>{workspaceRoles.map((role) => <option key={role.id} value={role.id}>{role.name} — {role.description}</option>)}</select></label><button className="primary-button" disabled={busy || !active}>{busy ? "Création…" : "Générer le lien"} <Plus size={15}/></button></form>{inviteLink && <div className="invite-link"><p>Lien prêt à transmettre (valable 7 jours, utilisable une seule fois) :</p><input readOnly value={inviteLink}/><button className="secondary-button compact" type="button" onClick={() => void navigator.clipboard?.writeText(inviteLink)}>Copier le lien</button></div>}</section></div></>}
          {view === "settings" && <><div className="page-title-row"><div><div className="eyebrow"><Settings2 size={14} /> CONFIGURATION</div><h1>Paramètres</h1><p className="muted">Les informations de ton compte et de ton espace.</p></div></div><div className="settings-card"><div className="settings-row"><div><strong>Compte connecté</strong><p>{user.email}</p></div><span className="settings-status"><Check size={14} /> Authentifié</span></div><div className="settings-row"><div><strong>Espace actif</strong><p>{active?.name ?? "Aucun espace sélectionné"}</p></div><span className="settings-status">{active ? "Disponible" : "—"}</span></div><div className="settings-row"><div><strong>Densité de l’interface</strong><p>Choisis l’espacement des cartes et des listes.</p></div><select value={preferences.density} onChange={(event) => void updatePreferences({ density: event.target.value as typeof preferences.density })}><option value="comfortable">Confortable</option><option value="compact">Compacte</option></select></div><div className="settings-row"><div><strong>Page de démarrage</strong><p>La section ouverte à ta connexion.</p></div><select value={preferences.startup} onChange={(event) => void updatePreferences({ startup: event.target.value as typeof preferences.startup })}><option value="overview">Vue d’ensemble</option><option value="dashboards">Dashboards</option><option value="modules">Modules</option></select></div><div className="settings-row"><div><strong>Identifiant utilisateur</strong><p className="mono">{user.id}</p></div><button className="secondary-button compact" onClick={() => void navigator.clipboard?.writeText(user.id)}>Copier</button></div></div></>}
        </div>
      </section>

      {showCreateWorkspace && <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setShowCreateWorkspace(false); }}><form className="modal" onSubmit={createWorkspace}><div className="modal-head"><div><div className="card-kicker">NOUVEL ENVIRONNEMENT</div><h2>Créer un espace</h2></div><button type="button" className="icon-button" onClick={() => setShowCreateWorkspace(false)}><X size={18} /></button></div><label>Nom de l’espace<input autoFocus value={workspaceName} onChange={(e) => setWorkspaceName(e.target.value)} placeholder="Ex. Projets personnels" maxLength={100} required /></label><label>Description <span className="optional">OPTIONNEL</span><textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="À quoi servira cet espace ?" rows={3} /></label>{message && <div className="notice">{message}</div>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setShowCreateWorkspace(false)}>Annuler</button><button className="primary-button" disabled={busy || !workspaceName.trim()}>{busy ? "Création…" : "Créer l’espace"} <ArrowRight size={16} /></button></div></form></div>}

      {showAddWidget && <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setShowAddWidget(false); }}><form className="modal" onSubmit={addWidget}><div className="modal-head"><div><div className="card-kicker">COMPOSITION DU DASHBOARD</div><h2>Ajouter un widget</h2></div><button type="button" className="icon-button" onClick={() => setShowAddWidget(false)}><X size={18}/></button></div>{installedItems.length ? <label>Module installé<select value={widgetModuleId} onChange={(e) => setWidgetModuleId(e.target.value)} required><option value="">Choisir un module…</option>{installedItems.map((item) => <option key={item.id} value={item.id}>{item.display_name || item.module_name}</option>)}</select></label> : <div className="notice">Aucun module installé. Installe-en un depuis le catalogue avant de continuer.</div>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setShowAddWidget(false)}>Annuler</button><button className="primary-button" disabled={busy || !widgetModuleId}>{busy ? "Ajout…" : "Ajouter au dashboard"} <ArrowRight size={16}/></button></div></form></div>}
      {showCreateDashboard && <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setShowCreateDashboard(false); }}><form className="modal" onSubmit={createDashboard}><div className="modal-head"><div><div className="card-kicker">NOUVEAU TABLEAU DE BORD</div><h2>Créer un dashboard</h2></div><button type="button" className="icon-button" onClick={() => setShowCreateDashboard(false)}><X size={18} /></button></div><label>Nom du dashboard<input autoFocus value={dashboardName} onChange={(e) => setDashboardName(e.target.value)} placeholder="Ex. Vue générale" maxLength={100} required /></label><label>Description <span className="optional">OPTIONNEL</span><textarea value={dashboardDescription} onChange={(e) => setDashboardDescription(e.target.value)} placeholder="À quoi servira ce dashboard ?" rows={3} /></label>{message && <div className="notice">{message}</div>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setShowCreateDashboard(false)}>Annuler</button><button className="primary-button" disabled={busy || !dashboardName.trim()}>{busy ? "Création…" : "Créer le dashboard"} <ArrowRight size={16} /></button></div></form></div>}
    </main>
  );
}


function NotesWidget({ installedModuleId, workspaceId, userId }: { installedModuleId: string; workspaceId: string; userId: string }) {
  const [notes, setNotes] = useState<{ id: string; data: { title?: string; content?: string }; created_at: string }[]>([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    supabase.from("module_records").select("id,data,created_at")
      .eq("installed_module_id", installedModuleId).is("deleted_at", null).order("created_at", { ascending: false })
      .then(({ data, error: loadError }) => {
        if (!alive) return;
        if (loadError) setError(loadError.message);
        else setNotes((data ?? []) as typeof notes);
      });
    return () => { alive = false; };
  }, [installedModuleId]);

  async function saveNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !title.trim() || !content.trim()) return;
    setBusy(true); setError("");
    const { data, error: saveError } = await supabase.from("module_records").insert({
      workspace_id: workspaceId, installed_module_id: installedModuleId,
      created_by: userId, data: { title: title.trim(), content: content.trim() },
    }).select("id,data,created_at").single();
    setBusy(false);
    if (saveError) { setError(saveError.message); return; }
    setNotes((items) => [data as typeof notes[number], ...items]);
    setTitle(""); setContent("");
  }

  async function deleteNote(id: string) {
    if (!supabase) return;
    setBusy(true); setError("");
    const { error: deleteError } = await supabase.from("module_records").delete().eq("id", id);
    setBusy(false);
    if (deleteError) { setError(deleteError.message); return; }
    setNotes((items) => items.filter((note) => note.id !== id));
  }

  return <div className="notes-widget">
    <form className="note-compose" onSubmit={saveNote}>
      <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Titre de la note" maxLength={120} required/>
      <textarea value={content} onChange={(event) => setContent(event.target.value)} placeholder="Écris quelque chose…" rows={3} required/>
      <button className="install-button" disabled={busy || !title.trim() || !content.trim()}>{busy ? "Enregistrement…" : "Enregistrer la note"} <Plus size={12}/></button>
    </form>
    {error && <div className="notice">{error}</div>}
    <div className="notes-list">{notes.length === 0 ? <p className="notes-empty">Aucune note pour le moment.</p> : notes.map((note) => <article className="note-item" key={note.id}>
      <div><strong>{note.data.title || "Sans titre"}</strong><p>{note.data.content}</p><small>{new Date(note.created_at).toLocaleString("fr-FR")}</small></div>
      <button className="icon-button danger-icon" title="Supprimer la note" disabled={busy} onClick={() => void deleteNote(note.id)}><Trash2 size={14}/></button>
    </article>)}</div>
  </div>;
}


function TasksWidget({ installedModuleId, workspaceId, userId }: { installedModuleId: string; workspaceId: string; userId: string }) {
  type Task = { id: string; data: { title?: string; description?: string; status?: "todo" | "doing" | "done"; priority?: "low" | "normal" | "high"; due_date?: string }; created_at: string };
  const [tasks, setTasks] = useState<Task[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<"low" | "normal" | "high">("normal");
  const [dueDate, setDueDate] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    supabase.from("module_records").select("id,data,created_at")
      .eq("installed_module_id", installedModuleId).is("deleted_at", null).order("created_at", { ascending: false })
      .then(({ data, error: loadError }) => {
        if (!alive) return;
        if (loadError) setError(loadError.message);
        else setTasks((data ?? []) as Task[]);
      });
    return () => { alive = false; };
  }, [installedModuleId]);

  async function createTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !title.trim()) return;
    setBusy(true); setError("");
    const taskData = { title: title.trim(), description: description.trim(), status: "todo" as const, priority, due_date: dueDate || "" };
    const { data, error: saveError } = await supabase.from("module_records").insert({
      workspace_id: workspaceId, installed_module_id: installedModuleId, created_by: userId, data: taskData,
    }).select("id,data,created_at").single();
    setBusy(false);
    if (saveError) { setError(saveError.message); return; }
    setTasks((items) => [data as Task, ...items]);
    setTitle(""); setDescription(""); setPriority("normal"); setDueDate(""); setShowForm(false);
  }

  async function updateTask(task: Task, patch: Partial<Task["data"]>) {
    if (!supabase) return;
    setBusy(true); setError("");
    const next = { ...task.data, ...patch };
    const { error: updateError } = await supabase.from("module_records").update({ data: next }).eq("id", task.id);
    setBusy(false);
    if (updateError) { setError(updateError.message); return; }
    setTasks((items) => items.map((item) => item.id === task.id ? { ...item, data: next } : item));
  }

  async function deleteTask(id: string) {
    if (!supabase) return;
    setBusy(true); setError("");
    const { error: deleteError } = await supabase.from("module_records").delete().eq("id", id);
    setBusy(false);
    if (deleteError) { setError(deleteError.message); return; }
    setTasks((items) => items.filter((task) => task.id !== id));
  }

  const pending = tasks.filter((task) => task.data.status !== "done");
  const completed = tasks.filter((task) => task.data.status === "done");
  return <div className="tasks-widget">
    <div className="tasks-summary"><span><strong>{pending.length}</strong> à faire</span><span><strong>{completed.length}</strong> terminée{completed.length > 1 ? "s" : ""}</span><button className="install-button" type="button" onClick={() => setShowForm((value) => !value)}><Plus size={12}/>{showForm ? "Fermer" : "Nouvelle tâche"}</button></div>
    {showForm && <form className="task-compose" onSubmit={createTask}>
      <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Nom de la tâche" maxLength={140} required/>
      <textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Description (facultative)" rows={2}/>
      <div className="task-form-row"><label>Priorité<select value={priority} onChange={(event) => setPriority(event.target.value as typeof priority)}><option value="low">Basse</option><option value="normal">Normale</option><option value="high">Haute</option></select></label><label>Échéance<input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)}/></label></div>
      <button className="install-button" disabled={busy || !title.trim()}>{busy ? "Enregistrement…" : "Créer la tâche"} <Plus size={12}/></button>
    </form>}
    {error && <div className="notice">{error}</div>}
    <div className="task-list">{tasks.length === 0 ? <p className="notes-empty">Aucune tâche pour le moment.</p> : tasks.map((task) => <article className={`task-item ${task.data.status === "done" ? "is-done" : ""}`} key={task.id}>
      <button className="task-check" type="button" disabled={busy} title={task.data.status === "done" ? "Marquer à faire" : "Terminer"} onClick={() => void updateTask(task, { status: task.data.status === "done" ? "todo" : "done" })}>{task.data.status === "done" ? <Check size={14}/> : null}</button>
      <div className="task-copy"><strong>{task.data.title || "Sans titre"}</strong>{task.data.description && <p>{task.data.description}</p>}<div className="task-meta">{task.data.due_date && <span>Échéance : {new Date(task.data.due_date + "T12:00:00").toLocaleDateString("fr-FR")}</span>}<span className={`task-priority priority-${task.data.priority || "normal"}`}>Priorité {task.data.priority === "high" ? "haute" : task.data.priority === "low" ? "basse" : "normale"}</span></div></div>
      <button className="icon-button danger-icon" type="button" title="Supprimer la tâche" disabled={busy} onClick={() => void deleteTask(task.id)}><Trash2 size={14}/></button>
    </article>)}</div>
  </div>;
}


function CalendarWidget({ installedModuleId, workspaceId, userId }: { installedModuleId: string; workspaceId: string; userId: string }) {
  type EventItem = { id: string; data: { title?: string; description?: string; date?: string; color?: string }; created_at: string };
  const [events, setEvents] = useState<EventItem[]>([]);
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(() => localDateKey(new Date()));
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [eventDate, setEventDate] = useState(() => localDateKey(new Date()));
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    supabase.from("module_records").select("id,data,created_at")
      .eq("installed_module_id", installedModuleId).is("deleted_at", null).order("created_at", { ascending: false })
      .then(({ data, error: loadError }) => {
        if (!alive) return;
        if (loadError) setError(loadError.message);
        else setEvents((data ?? []) as EventItem[]);
      });
    return () => { alive = false; };
  }, [installedModuleId]);

  async function createEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !title.trim() || !eventDate) return;
    setBusy(true); setError("");
    const { data, error: saveError } = await supabase.from("module_records").insert({
      workspace_id: workspaceId, installed_module_id: installedModuleId, created_by: userId,
      data: { title: title.trim(), description: description.trim(), date: eventDate, color: "purple" },
    }).select("id,data,created_at").single();
    setBusy(false);
    if (saveError) { setError(saveError.message); return; }
    setEvents((items) => [data as EventItem, ...items]);
    setSelectedDate(eventDate); setMonth(new Date(Number(eventDate.slice(0,4)), Number(eventDate.slice(5,7))-1, 1));
    setTitle(""); setDescription(""); setShowForm(false);
  }

  async function deleteEvent(id: string) {
    if (!supabase) return;
    setBusy(true); setError("");
    const { error: deleteError } = await supabase.from("module_records").delete().eq("id", id);
    setBusy(false);
    if (deleteError) { setError(deleteError.message); return; }
    setEvents((items) => items.filter((item) => item.id !== id));
  }

  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstOffset = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const dayCount = new Date(year, monthIndex + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((firstOffset + dayCount) / 7) * 7 }, (_, index) => {
    const day = index - firstOffset + 1;
    return day > 0 && day <= dayCount ? day : null;
  });
  const selectedEvents = events.filter((item) => item.data.date === selectedDate);
  const monthName = month.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });

  return <div className="calendar-widget">
    <div className="calendar-head"><button type="button" className="icon-button" aria-label="Mois précédent" onClick={() => setMonth(new Date(year, monthIndex - 1, 1))}><ArrowLeft size={15}/></button><strong>{monthName}</strong><button type="button" className="icon-button" aria-label="Mois suivant" onClick={() => setMonth(new Date(year, monthIndex + 1, 1))}><ArrowRight size={15}/></button><button type="button" className="install-button" onClick={() => { setEventDate(selectedDate); setShowForm((value) => !value); }}><Plus size={12}/>{showForm ? "Fermer" : "Événement"}</button></div>
    <div className="calendar-grid calendar-weekdays">{["Lun","Mar","Mer","Jeu","Ven","Sam","Dim"].map((day) => <span key={day}>{day}</span>)}</div>
    <div className="calendar-grid calendar-days">{cells.map((day, index) => {
      const key = day ? localDateKey(new Date(year, monthIndex, day)) : "";
      const count = events.filter((item) => item.data.date === key).length;
      return <button type="button" key={index} disabled={!day} className={`calendar-day ${key === selectedDate ? "selected" : ""} ${key === localDateKey(new Date()) ? "today" : ""}`} onClick={() => day && setSelectedDate(key)}>{day ?? ""}{count > 0 && <i>{count}</i>}</button>;
    })}</div>
    {showForm && <form className="calendar-compose" onSubmit={createEvent}><input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Nom de l’événement" maxLength={120} required/><input type="date" value={eventDate} onChange={(event) => setEventDate(event.target.value)} required/><textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Détails (facultatifs)" rows={2}/><button className="install-button" disabled={busy || !title.trim()}>{busy ? "Enregistrement…" : "Ajouter au calendrier"} <Plus size={12}/></button></form>}
    {error && <div className="notice">{error}</div>}
    <div className="calendar-events"><div className="calendar-events-title"><strong>{new Date(selectedDate + "T12:00:00").toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"})}</strong><span>{selectedEvents.length} événement{selectedEvents.length > 1 ? "s" : ""}</span></div>{selectedEvents.length === 0 ? <p className="notes-empty">Aucun événement prévu.</p> : selectedEvents.map((item) => <article className="calendar-event" key={item.id}><div><strong>{item.data.title || "Sans titre"}</strong>{item.data.description && <p>{item.data.description}</p>}</div><button type="button" className="icon-button danger-icon" title="Supprimer l’événement" disabled={busy} onClick={() => void deleteEvent(item.id)}><Trash2 size={14}/></button></article>)}</div>
  </div>;
}

function localDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
}

function StatCard({ icon, label, value, detail }: { icon: ReactNode; label: string; value: string; detail: string }) {
  return <article className="stat-card"><div className="stat-icon">{icon}</div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-detail">{detail}</div></article>;
}

function EmptyPanel({ title, detail, action, onAction }: { title: string; detail: string; action?: string; onAction?: () => void }) {
  return <div className="empty-state"><div className="empty-icon"><Compass size={25} /></div><h3>{title}</h3><p>{detail}</p>{action && onAction && <button className="primary-button" onClick={onAction}><Plus size={16} /> {action}</button>}</div>;
}

function Brand() {
  return <div className="brand"><div className="brand-mark"><Command size={21} /></div><div><strong>NEXUS</strong><small>CONTROL CENTER</small></div></div>;
}

function SetupScreen() {
  return <main className="setup-screen"><div className="setup-card"><Brand /><div className="eyebrow"><Sparkles size={14} /> DERNIÈRE ÉTAPE DE CONFIGURATION</div><h1>Connectons NEXUS<br /><span>à ton projet Supabase.</span></h1><p>Le frontend est prêt. Il manque simplement les deux paramètres publics de ton projet pour activer la connexion et les espaces de travail.</p><ol><li><b>1</b> Ouvre ton projet Supabase.</li><li><b>2</b> Va dans <strong>Project Settings → API</strong>.</li><li><b>3</b> Copie l’URL du projet et la clé <strong>anon / publishable</strong>.</li><li><b>4</b> Crée un fichier <code>.env</code> à la racine en suivant <code>.env.example</code>.</li></ol><div className="warning-note"><LockKeyhole size={16} /><span>Ne partage jamais la clé <strong>service_role</strong> ou une clé secrète. NEXUS n’en a pas besoin dans le navigateur.</span></div><a className="primary-button full link-button" href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">Ouvrir Supabase <ArrowRight size={17} /></a><div className="setup-foot"><Check size={14} /> Interface, authentification et espaces de travail préparés</div></div></main>;
}


type WeatherPlace = { name: string; country?: string; latitude: number; longitude: number; timezone?: string };
type WeatherNow = { temperature_2m: number; apparent_temperature: number; relative_humidity_2m: number; is_day: number; precipitation: number; weather_code: number; wind_speed_10m: number };

function weatherDescription(code: number) {
  if (code === 0) return "Ciel dégagé";
  if ([1, 2].includes(code)) return "Peu nuageux";
  if (code === 3) return "Couvert";
  if ([45, 48].includes(code)) return "Brouillard";
  if ([51, 53, 55, 56, 57].includes(code)) return "Bruine";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "Pluie";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "Neige";
  if ([95, 96, 99].includes(code)) return "Orage";
  return "Conditions variables";
}

function WeatherWidget({ installedModuleId }: { installedModuleId: string }) {
  const [query, setQuery] = useState("");
  const [place, setPlace] = useState<WeatherPlace | null>(null);
  const [weather, setWeather] = useState<WeatherNow | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function loadWeather(nextPlace: WeatherPlace) {
    setBusy(true); setError(""); setPlace(nextPlace);
    try {
      const params = new URLSearchParams({
        latitude: String(nextPlace.latitude), longitude: String(nextPlace.longitude),
        current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m",
        timezone: "auto",
      });
      const response = await fetch("https://api.open-meteo.com/v1/forecast?" + params.toString());
      if (!response.ok) throw new Error("Le service météo ne répond pas pour le moment.");
      const result = await response.json() as { current?: WeatherNow };
      if (!result.current) throw new Error("Aucune donnée météo reçue.");
      setWeather(result.current);
      localStorage.setItem("nexus-weather-" + installedModuleId, JSON.stringify(nextPlace));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Impossible de charger la météo.");
    } finally { setBusy(false); }
  }

  useEffect(() => {
    try {
      const saved = localStorage.getItem("nexus-weather-" + installedModuleId);
      if (saved) {
        const parsed = JSON.parse(saved) as WeatherPlace;
        if (typeof parsed.latitude === "number" && typeof parsed.longitude === "number") void loadWeather(parsed);
      }
    } catch { setError("La ville mémorisée est illisible. Recherche une ville à nouveau."); }
  }, [installedModuleId]);

  async function searchCity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!query.trim()) return;
    setBusy(true); setError("");
    try {
      const params = new URLSearchParams({ name: query.trim(), count: "1", language: "fr", format: "json" });
      const response = await fetch("https://geocoding-api.open-meteo.com/v1/search?" + params.toString());
      if (!response.ok) throw new Error("La recherche de ville a échoué.");
      const result = await response.json() as { results?: Array<{ name: string; country?: string; latitude: number; longitude: number; timezone?: string }> };
      const found = result.results?.[0];
      if (!found) throw new Error("Aucune ville trouvée. Essaie un nom plus précis.");
      setQuery("");
      await loadWeather(found);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Impossible de trouver cette ville.");
      setBusy(false);
    }
  }

  function useMyLocation() {
    if (!navigator.geolocation) { setError("La géolocalisation n'est pas disponible sur cet appareil."); return; }
    setBusy(true); setError("");
    navigator.geolocation.getCurrentPosition(async (position) => {
      const coords = { latitude: position.coords.latitude, longitude: position.coords.longitude };
      try {
        const params = new URLSearchParams({ latitude: String(coords.latitude), longitude: String(coords.longitude), count: "1", language: "fr", format: "json" });
        const response = await fetch("https://geocoding-api.open-meteo.com/v1/reverse?" + params.toString());
        const result = response.ok ? await response.json() as { results?: Array<{ name: string; country?: string; latitude: number; longitude: number; timezone?: string }> } : {};
        const found = result.results?.[0];
        await loadWeather(found ? { ...found, ...coords } : { name: "Ma position", ...coords });
      } catch { await loadWeather({ name: "Ma position", ...coords }); }
    }, () => { setBusy(false); setError("Position refusée ou indisponible. Recherche une ville manuellement."); }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
  }

  return <div className="weather-widget">
    <form className="weather-search" onSubmit={searchCity}>
      <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechercher une ville…" aria-label="Ville pour la météo" />
      <button className="install-button" type="submit" disabled={busy || !query.trim()}>Chercher</button>
    </form>
    <button className="weather-location" type="button" onClick={useMyLocation} disabled={busy}>◎ Utiliser ma position</button>
    {busy && <p className="weather-state">Chargement de la météo…</p>}
    {error && <p className="weather-error">{error}</p>}
    {weather && place && <div className="weather-current">
      <div className="weather-place"><strong>{place.name}</strong><span>{place.country ?? "Position actuelle"}</span></div>
      <div className="weather-main"><strong>{Math.round(weather.temperature_2m)}°</strong><span>{weatherDescription(weather.weather_code)}</span></div>
      <div className="weather-details">
        <span>Ressenti <b>{Math.round(weather.apparent_temperature)}°</b></span>
        <span>Humidité <b>{weather.relative_humidity_2m}%</b></span>
        <span>Vent <b>{Math.round(weather.wind_speed_10m)} km/h</b></span>
        <span>Précipitations <b>{weather.precipitation} mm</b></span>
      </div>
    </div>}
    {!weather && !busy && !error && <p className="weather-state">Choisis une ville ou utilise ta position pour afficher la météo actuelle.</p>}
    <small className="weather-credit">Données météo : Open-Meteo</small>
  </div>;
}
