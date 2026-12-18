import { useEffect, useMemo, useRef, useState } from "react";
import {
  Search, Plus, Send, Paperclip, MessageCircle, Users,
  UserRound, ArrowLeft, X, RefreshCw
} from "lucide-react";
import apiFetch from "../api";
import "./Communication.css";

const initials = name => (name || "?")
  .split(" ").filter(Boolean).slice(0, 2)
  .map(x => x[0].toUpperCase()).join("");

const color = name => ["pink", "purple", "blue", "orange", "green"][
  (name || "").length % 5
];

const time = value => value
  ? new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  : "";

export default function Communication() {
  const [contacts, setContacts] = useState([]);
  const [chats, setChats] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("Chats");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [modal, setModal] = useState("");
  const [groupName, setGroupName] = useState("");
  const [groupType, setGroupType] = useState("group");
  const [selectedPeople, setSelectedPeople] = useState([]);
  const [file, setFile] = useState(null);
  const bottomRef = useRef(null);
  const fileRef = useRef(null);

  const selected = chats.find(c => c.id === selectedId);

  async function request(path, options = {}) {
    const response = await apiFetch(path, options);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Request failed");
    return data;
  }

  async function loadChats() {
    const rows = await request("/api/communication/conversations");
    setChats(rows);
  }

  async function loadContacts() {
    const rows = await request("/api/communication/contacts");
    setContacts(rows);
  }

  async function loadMessages(id) {
    if (!id) return;
    const rows = await request(`/api/communication/${id}/messages`);
    setMessages(rows);
    await request(`/api/communication/${id}/read`, { method: "POST" });
    loadChats().catch(() => {});
  }

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        setLoading(true);
        setError("");
        const [people, conversations] = await Promise.all([
          request("/api/communication/contacts"),
          request("/api/communication/conversations")
        ]);
        if (!active) return;
        setContacts(people);
        setChats(conversations);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setMessages([]);
      return;
    }
    loadMessages(selectedId).catch(err => setError(err.message));
    const timer = setInterval(() => {
      loadMessages(selectedId).catch(() => {});
    }, 3000);
    return () => clearInterval(timer);
  }, [selectedId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const filteredContacts = useMemo(() => contacts.filter(c =>
    `${c.name} ${c.role} ${c.department || ""} ${c.employee_id}`
      .toLowerCase().includes(search.toLowerCase())
  ), [contacts, search]);

  const filteredChats = useMemo(() => chats.filter(c =>
    (c.display_name || c.name || "").toLowerCase().includes(search.toLowerCase())
  ), [chats, search]);

  async function startChat(contact) {
    try {
      const result = await request("/api/communication/direct", {
        method: "POST",
        body: JSON.stringify({ employee_id: contact.employee_id })
      });
      await loadChats();
      setSelectedId(result.id);
      setTab("Chats");
      setSearch("");
      setModal("");
    } catch (err) {
      setError(err.message);
    }
  }

  async function createGroup(e) {
    e.preventDefault();
    try {
      const result = await request("/api/communication/groups", {
        method: "POST",
        body: JSON.stringify({
          name: groupName,
          type: groupType,
          employee_ids: selectedPeople
        })
      });
      await loadChats();
      setSelectedId(result.id);
      setModal("");
      setGroupName("");
      setSelectedPeople([]);
    } catch (err) {
      setError(err.message);
    }
  }

  async function sendMessage(e) {
    e.preventDefault();
    if ((!message.trim() && !file) || !selectedId || sending) return;

    try {
      setSending(true);
      let attachment;
      if (file) {
        if (file.size > 3 * 1024 * 1024) {
          throw new Error("Please select a file smaller than 3 MB.");
        }
        attachment = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve({
            name: file.name,
            mime: file.type || "application/octet-stream",
            data: reader.result
          });
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      }

      await request(`/api/communication/${selectedId}/messages`, {
        method: "POST",
        body: JSON.stringify({ body: message.trim(), attachment })
      });

      setMessage("");
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      await loadMessages(selectedId);
      await loadChats();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="communication-page">
      <header className="communication-heading">
        <div>
          <span className="communication-eyebrow">OFFICEIQ WORKSPACE</span>
          <h1>Communication</h1>
          <p>Connect, share updates and collaborate with your team.</p>
        </div>
        <button className="new-chat-btn" onClick={() => setModal("new")}>
          <Plus size={18} /> New Chat
        </button>
      </header>

      {error && (
        <div className="comm-alert">
          <span>{error}</span>
          <button onClick={() => setError("")}><X size={16} /></button>
        </div>
      )}

      <div className="chat-workspace">
        <aside className={`chat-sidebar ${selectedId ? "mobile-hidden" : ""}`}>
          <div className="chat-sidebar-top">
            <h2>Messages</h2>
            <button className="icon-button" onClick={() => setModal("new")}>
              <Plus size={19} />
            </button>
          </div>

          <div className="chat-search">
            <Search size={17} />
            <input
              placeholder="Search people or chats..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <div className="chat-tabs">
            {[
              { label: "Chats", icon: MessageCircle },
              { label: "Groups", icon: Users },
              { label: "Contacts", icon: UserRound }
            ].map(item => {
              const Icon = item.icon;
              return (
                <button key={item.label}
                  className={tab === item.label ? "active" : ""}
                  onClick={() => setTab(item.label)}>
                  <Icon size={15} /> {item.label}
                </button>
              );
            })}
          </div>

          <div className="conversation-list">
            {loading && <div className="empty-list">Loading communication...</div>}

            {!loading && tab === "Chats" && (
              filteredChats.filter(c => c.conversation_type === "direct").length
                ? filteredChats.filter(c => c.conversation_type === "direct").map(c => (
                  <button key={c.id}
                    className={`conversation-item ${selectedId === c.id ? "selected" : ""}`}
                    onClick={() => setSelectedId(c.id)}>
                    <div className={`chat-avatar ${color(c.display_name)}`}>
                      {initials(c.display_name)}
                    </div>
                    <div className="conversation-info">
                      <div className="conversation-name-row">
                        <strong>{c.display_name}</strong>
                        <span>{time(c.last_message_at)}</span>
                      </div>
                      <p>{c.last_message || "Start a conversation"}</p>
                      <small>{Number(c.unread_count) > 0 ? `${c.unread_count} unread` : "Private chat"}</small>
                    </div>
                  </button>
                )) : <div className="empty-list">No private chats yet. Select a contact to begin.</div>
            )}

            {!loading && tab === "Groups" && (
              filteredChats.filter(c => c.conversation_type === "group").length
                ? filteredChats.filter(c => c.conversation_type === "group").map(c => (
                  <button key={c.id}
                    className={`conversation-item ${selectedId === c.id ? "selected" : ""}`}
                    onClick={() => setSelectedId(c.id)}>
                    <div className="chat-avatar purple"><Users size={20} /></div>
                    <div className="conversation-info">
                      <div className="conversation-name-row">
                        <strong>{c.name}</strong><span>{time(c.last_message_at)}</span>
                      </div>
                      <p>{c.last_message || "Group discussion"}</p>
                      <small>{Number(c.unread_count) > 0 ? `${c.unread_count} unread` : "Group conversation"}</small>
                    </div>
                  </button>
                )) : <div className="empty-list">No groups yet. Create a group discussion.</div>
            )}

            {!loading && tab === "Contacts" && (
              filteredContacts.length ? filteredContacts.map(c => (
                <button key={c.employee_id} className="conversation-item"
                  onClick={() => startChat(c)}>
                  <div className={`chat-avatar ${color(c.name)}`}>{initials(c.name)}</div>
                  <div className="conversation-info">
                    <strong>{c.name}</strong>
                    <p>{c.department || "OfficeIQ team"}</p>
                    <small>{c.role} · {c.employee_id}</small>
                  </div>
                </button>
              )) : <div className="empty-list">No employees found.</div>
            )}
          </div>
        </aside>

        <section className={`chat-main ${!selectedId ? "mobile-hidden" : ""}`}>
          {selected ? (
            <>
              <div className="chat-main-header">
                <button className="comm-back" onClick={() => setSelectedId(null)}>
                  <ArrowLeft size={19} />
                </button>
                <div className="chat-avatar purple">
                  {selected.conversation_type === "group"
                    ? <Users size={20} />
                    : initials(selected.display_name)}
                </div>
                <div>
                  <h3>{selected.display_name}</h3>
                  <p>{selected.conversation_type === "group" ? "Group discussion" : "OfficeIQ employee"}</p>
                </div>
                <button className="icon-button refresh-chat"
                  title="Refresh messages" onClick={() => loadMessages(selectedId)}>
                  <RefreshCw size={17} />
                </button>
              </div>

              <div className="chat-messages">
                {messages.length === 0 && (
                  <div className="chat-welcome">
                    <div><MessageCircle size={30} /></div>
                    <h3>Start the conversation</h3>
                    <p>Your messages will be saved and available when you return.</p>
                  </div>
                )}

                {messages.map(m => (
                  <div key={m.id} className={`message-row ${m.sender_id === selected.created_by && false ? "other" : m.sender_name === "me" ? "mine" : "other"}`}>
                    <div className="message-bubble">
                      {m.sender_name !== "me" && <small className="message-sender">{m.sender_name}</small>}
                      {m.body && <p>{m.body}</p>}
                      {m.attachment_name && (
                        <a className="comm-attachment"
                          href={`${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api/communication/attachment/${m.id}`}
                          target="_blank" rel="noreferrer">
                          <Paperclip size={15} /> {m.attachment_name}
                        </a>
                      )}
                      <time>{time(m.created_at)}</time>
                    </div>
                  </div>
                ))}
                <div ref={bottomRef} />
              </div>

              <form className="message-composer" onSubmit={sendMessage}>
                {file && (
                  <div className="selected-file">
                    <Paperclip size={14} /> {file.name}
                    <button type="button" onClick={() => {
                      setFile(null);
                      if (fileRef.current) fileRef.current.value = "";
                    }}><X size={14} /></button>
                  </div>
                )}
                <button type="button" className="composer-icon"
                  title="Attach file" onClick={() => fileRef.current?.click()}>
                  <Paperclip size={19} />
                </button>
                <input ref={fileRef} type="file" hidden
                  onChange={e => setFile(e.target.files?.[0] || null)} />
                <input value={message} onChange={e => setMessage(e.target.value)}
                  placeholder="Write your message..." />
                <button className="send-button" disabled={sending}>
                  <Send size={18} /> {sending ? "Sending" : "Send"}
                </button>
              </form>
            </>
          ) : (
            <div className="chat-empty-state">
              <div className="chat-empty-icon"><MessageCircle size={38} /></div>
              <h2>Your team's communication space</h2>
              <p>Select a conversation or start a new chat with an employee.</p>
              <button className="new-chat-btn" onClick={() => setModal("new")}>
                <Plus size={17} /> Start a conversation
              </button>
            </div>
          )}
        </section>
      </div>

      {modal && (
        <div className="comm-modal-backdrop" onClick={() => setModal("")}>
          <div className="comm-modal" onClick={e => e.stopPropagation()}>
            <div className="comm-modal-heading">
              <div>
                <span>OFFICEIQ WORKSPACE</span>
                <h2>{modal === "new" ? "Start a conversation" : "Create group"}</h2>
              </div>
              <button onClick={() => setModal("")}><X size={20} /></button>
            </div>

            <div className="comm-modal-actions">
              <button onClick={() => setModal("new")}>Private chat</button>
              <button onClick={() => setModal("group")}>Group / Department / Project</button>
            </div>

            {modal === "new" ? (
              <>
                <div className="chat-search modal-search">
                  <Search size={17} />
                  <input placeholder="Search employees..."
                    value={search} onChange={e => setSearch(e.target.value)} />
                </div>
                <div className="modal-contact-list">
                  {filteredContacts.map(c => (
                    <button key={c.employee_id} className="conversation-item"
                      onClick={() => startChat(c)}>
                      <div className={`chat-avatar ${color(c.name)}`}>{initials(c.name)}</div>
                      <div className="conversation-info">
                        <strong>{c.name}</strong>
                        <p>{c.department || "OfficeIQ team"} · {c.role}</p>
                      </div>
                      <Plus size={17} />
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <form className="group-form" onSubmit={createGroup}>
                <label>Discussion name</label>
                <input required value={groupName}
                  onChange={e => setGroupName(e.target.value)}
                  placeholder="Example: Website Project Team" />
                <label>Discussion type</label>
                <select value={groupType} onChange={e => setGroupType(e.target.value)}>
                  <option value="group">General group</option>
                  <option value="department">Department discussion</option>
                  <option value="project">Project discussion</option>
                </select>
                <label>Select members</label>
                <div className="modal-contact-list group-members">
                  {contacts.map(c => (
                    <label key={c.employee_id} className="member-choice">
                      <input type="checkbox" checked={selectedPeople.includes(c.employee_id)}
                        onChange={e => setSelectedPeople(old =>
                          e.target.checked ? [...old, c.employee_id]
                            : old.filter(id => id !== c.employee_id))} />
                      <span>{c.name}</span>
                      <small>{c.department || c.role}</small>
                    </label>
                  ))}
                </div>
                <button className="new-chat-btn" type="submit">
                  <Users size={17} /> Create discussion
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
