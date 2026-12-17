import Link from "next/link";
import { threadMessages, threads } from "@coach/db";
import { formatStamp } from "@coach/shared";
import { markReadAction, messageAction } from "@/app/actions";
import { LiveRefresh } from "@/components/live-refresh";
import { database, requireCoach } from "@/lib/auth";
export default async function MessagesPage({ searchParams }: {
    searchParams: Promise<{
        client?: string;
    }>;
}) {
    const query = await searchParams;
    const session = await requireCoach();
    const db = await database();
    const list = await threads(db, session);
    const picked = query.client && list.some((thread) => thread.client_id === query.client) ? query.client : "";
    const selected = picked || list[0]?.client_id;
    const messages = selected ? await threadMessages(db, session, selected) : [];
    const current = list.find((thread) => thread.client_id === selected);
    return (<div>
      <LiveRefresh />
      <h1 className="h1">Messages</h1>
      <p className="lede">One thread per client. New messages appear on their own. Group chat is not in this version.</p>
      <div className={picked ? "split has-thread" : "split"} style={{ marginTop: 16 }}>
        <div className="stack">
          {list.map((thread) => (<Link key={thread.id} href={`/messages?client=${thread.client_id}`} className={`thread ${picked && thread.client_id === selected ? "active" : ""}`}>
              <strong>{thread.name}</strong>
              {thread.unread ? <span className="badge">{thread.unread}</span> : null}
              <small>{thread.last?.body ?? "No messages yet"}</small>
            </Link>))}
        </div>
        <section className="card">
          <Link className="btn threads-back" href="/messages">All threads</Link>
          {current ? <h2 style={{ marginTop: 0 }}>{current.name}</h2> : <p>No clients yet.</p>}
          {messages.map((message) => (<div key={message.id} className={`msg ${message.sender_role}`}>
              {message.body}
              <small>{message.sender_role} · {formatStamp(message.sent_at)}</small>
            </div>))}
          {selected ? (<form className="stack" action={messageAction} style={{ marginTop: 16 }}>
              <input type="hidden" name="clientId" value={selected}/>
              <textarea name="body" required placeholder="Write to the client"/>
              <div className="row">
                <button className="btn primary" type="submit">Send</button>
                <button className="btn" type="submit" formAction={markReadAction}>Mark read</button>
              </div>
            </form>) : null}
        </section>
      </div>
    </div>);
}
