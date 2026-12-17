"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { clientNavGroups, clientSections, coachNav } from "@coach/shared";
import { logoutAction } from "@/app/actions";

type Note = { id: string; title: string; body: string; href: string | null; read_at: string | null };
type ClientLink = { id: string; name: string };

export function Shell({
  name,
  business,
  todayLabel,
  unread,
  notes,
  clients,
  children,
}: {
  name: string;
  business: string;
  todayLabel: string;
  unread: number;
  notes: Note[];
  clients: ClientLink[];
  children: React.ReactNode;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [showNotes, setShowNotes] = useState(false);
  const [more, setMore] = useState(false);
  const groups = ["Workspace", "Library", "Manage"];

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
      }
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const pages = [
      ...coachNav,
      ...clients.flatMap((client) => clientSections(client.id).map((link) => ({ ...link, group: client.name }))),
    ];
    return pages.filter((item) => !needle || `${item.label} ${item.group}`.toLowerCase().includes(needle)).slice(0, 12);
  }, [query, clients]);

  return (
    <div className="shell">
      <aside className="sidebar">
        <Link href="/clients" className="brand">
          <div className="mark" />
          <div>
            <strong>{business}</strong>
            <span>Coach desk</span>
          </div>
        </Link>
        <nav className="nav">
          {groups.map((group) => (
            <div className="navgroup" key={group}>
              <p>{group}</p>
              {coachNav.filter((item) => item.group === group).map((item) => {
                const active = item.href === "/phone/" ? false : path === item.href || path.startsWith(`${item.href}/`);
                const className = active ? "active" : "";
                const badge = item.href === "/messages" && unread > 0 ? <span className="badge">{unread}</span> : null;
                if (item.href.startsWith("/phone")) {
                  return <a key={item.href} href="/preview">{item.label}</a>;
                }
                return (
                  <Link key={item.href} href={item.href} className={className}>
                    {item.label}
                    {badge}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="sidefoot">
          <strong>{name}</strong>
          Coach
          <form action={logoutAction} style={{ marginTop: 8 }}>
            <button className="btn ghost" type="submit">Sign out</button>
          </form>
        </div>
      </aside>
      <div className="main">
        <div className="topbar">
          <div className="modes" aria-label="Mode">
            <Link href="/clients" className="on">Coach</Link>
            <a href="/preview">Athlete</a>
          </div>
          <div className="when muted">Demo day · {todayLabel}</div>
          <div className="row">
            <button className="btn" type="button" onClick={() => setShowNotes((value) => !value)}>
              Alerts {notes.filter((note) => !note.read_at).length ? <span className="badge">{notes.filter((note) => !note.read_at).length}</span> : null}
            </button>
            <button className="btn" type="button" onClick={() => setOpen(true)}>Search</button>
          </div>
        </div>
        {showNotes ? (
          <div className="content" style={{ paddingBottom: 0 }}>
            <div className="card stack">
              {notes.length === 0 ? <p className="empty">No alerts.</p> : notes.slice(0, 6).map((note) => (
                <Link key={note.id} href={note.href || "/clients"}>
                  <strong>{note.title}</strong>
                  <div className="note">{note.body}</div>
                </Link>
              ))}
            </div>
          </div>
        ) : null}
        <div className="content">{children}</div>
      </div>
      <nav className="bottomnav" aria-label="Coach">
        <Link href="/clients" className={path.startsWith("/clients") ? "on" : ""}><i className="pip" />Desk</Link>
        <Link href="/check-ins" className={path.startsWith("/check-ins") ? "on" : ""}><i className="pip" />Review</Link>
        <Link href="/messages" className={path.startsWith("/messages") ? "on" : ""}><i className="pip" />Chat{unread > 0 ? ` ${unread}` : ""}</Link>
        <a href="/preview"><i className="pip" />Athlete</a>
        <button type="button" className={more ? "on" : ""} onClick={() => setMore(true)}><i className="pip" />More</button>
      </nav>
      {more ? (
        <div className="sheet" onClick={() => setMore(false)}>
          <div className="panel" onClick={(event) => event.stopPropagation()}>
            <div className="handle" />
            <button type="button" className="linkish" onClick={() => setMore(false)}>Close</button>
            <Link href="/billing" onClick={() => setMore(false)}>Billing</Link>
            <Link href="/calendar" onClick={() => setMore(false)}>Calendar</Link>
            <Link href="/check-ins/reminders" onClick={() => setMore(false)}>Reminders</Link>
            <Link href="/library/faqs" onClick={() => setMore(false)}>FAQs</Link>
            <Link href="/library/knowledge" onClick={() => setMore(false)}>Knowledge</Link>
            <Link href="/settings" onClick={() => setMore(false)}>Desk guide</Link>
            <Link href="/foods" onClick={() => setMore(false)}>Foods</Link>
            <Link href="/exercises" onClick={() => setMore(false)}>Exercises</Link>
            <Link href="/templates" onClick={() => setMore(false)}>Templates</Link>
            <Link href="/import" onClick={() => setMore(false)}>Import</Link>
            <Link href="/export" onClick={() => setMore(false)}>Export</Link>
            <Link href="/settings" onClick={() => setMore(false)}>Settings</Link>
            <form action={logoutAction}><button className="linkish" type="submit">Sign out</button></form>
          </div>
        </div>
      ) : null}
      {open ? (
        <div className="palette" onClick={() => setOpen(false)}>
          <div className="panel" onClick={(event) => event.stopPropagation()}>
            <input autoFocus placeholder="Go to a page or a client" value={query} onChange={(event) => setQuery(event.target.value)} />
            <div style={{ marginTop: 8 }}>
              {results.map((item) => (
                <Link key={item.href} href={item.href} onClick={() => setOpen(false)}>
                  {item.label} <span className="note">{item.group}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function ClientSubnav({ clientId }: { clientId: string }) {
  const path = usePathname();
  const groups = clientNavGroups(clientId);
  const active = groups.find((group) => group.links.some((link) => matches(path, link.href, clientId))) ?? groups[0];
  return (
    <div className="subnavs">
      <div className="subnav">
        {groups.map((group) => (
          <Link key={group.label} href={group.href} className={group.label === active.label ? "active" : ""}>{group.label}</Link>
        ))}
      </div>
      {active.links.length > 1 ? (
        <div className="subnav">
          {active.links.map((link) => (
            <Link key={link.href} href={link.href} className={matches(path, link.href, clientId) ? "active" : ""}>{link.label}</Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function matches(path: string, href: string, clientId: string) {
  if (href === `/clients/${clientId}`) return path === href;
  return path === href || path.startsWith(`${href}/`);
}
