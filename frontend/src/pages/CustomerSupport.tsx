import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ChevronRight,
  Clock,
  HeadphonesIcon,
  Mail,
  MessageSquare,
  Phone,
  RotateCcw,
  Send,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/sonner";
import { AccountSidebar } from "@/components/AccountSidebar";
import { apiBase, authFetch, getEmail, getToken } from "@/lib/auth";

type SupportReply = {
  id: string;
  sender: "admin" | "customer";
  message: string;
  createdAt: number;
};

type SupportTicket = {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: string;
  replies?: SupportReply[];
  createdAt: number;
  updatedAt?: number;
};

const CustomerSupport = () => {
  const navigate = useNavigate();
  const isLoggedIn = Boolean(getToken());
  const [name, setName] = useState("");
  const [email, setEmail] = useState(() => getEmail() || "");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [followUpText, setFollowUpText] = useState<Record<string, string>>({});
  const [sendingFollowUp, setSendingFollowUp] = useState<Record<string, boolean>>({});

  const loadMyTickets = useCallback(async () => {
    if (!getToken()) return;
    setLoadingTickets(true);
    try {
      const res = await authFetch(`${apiBase}/api/support/my`);
      if (res.ok) {
        const data = await res.json();
        setTickets(Array.isArray(data) ? data : []);
      }
    } catch {
      // ignore transient errors
    } finally {
      setLoadingTickets(false);
    }
  }, []);

  useEffect(() => {
    if (!getToken()) return;
    authFetch(`${apiBase}/api/auth/me`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user?.name) setName((prev) => prev || data.user.name);
        if (data?.user?.email) setEmail((prev) => prev || data.user.email);
      })
      .catch(() => {});
    loadMyTickets();
  }, [loadMyTickets]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      toast.error("Please fill in your name, email, and message.");
      return;
    }
    setSending(true);
    try {
      const caller = getToken() ? authFetch : fetch;
      const res = await caller(`${apiBase}/api/support`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          subject: subject.trim(),
          message: message.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Failed to send message.");
        return;
      }
      toast.success("Message sent! Our support team will get back to you shortly.");
      setSubject("");
      setMessage("");
      loadMyTickets();
    } catch {
      toast.error("Unable to connect to server.");
    } finally {
      setSending(false);
    }
  };

  const handleFollowUp = async (ticketId: string) => {
    const text = (followUpText[ticketId] || "").trim();
    if (!text) return;
    setSendingFollowUp((prev) => ({ ...prev, [ticketId]: true }));
    try {
      const res = await authFetch(`${apiBase}/api/support/${encodeURIComponent(ticketId)}/customer-reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Failed to send follow-up.");
        return;
      }
      setFollowUpText((prev) => ({ ...prev, [ticketId]: "" }));
      loadMyTickets();
    } catch {
      toast.error("Unable to connect to server.");
    } finally {
      setSendingFollowUp((prev) => ({ ...prev, [ticketId]: false }));
    }
  };

  return (
    <div className="px-3 sm:px-4 md:px-8 py-4 md:py-4 md:flex md:flex-col">
      <div className="w-full md:flex-1 md:grid md:grid-cols-[300px_minmax(0,1fr)] md:gap-5 md:items-stretch">
        <AccountSidebar active="customer-support" />

        <div className="min-w-0 space-y-5">
          <div className="md:hidden">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/account"))}
              className="-ml-2 text-muted-foreground hover:text-foreground hover:bg-primary/10"
            >
              <ArrowLeft className="h-4 w-4 mr-1.5" />
              Back
            </Button>
          </div>

          <div>
            <h1 className="font-serif text-2xl md:text-3xl font-bold uppercase tracking-wide">
              Customer Support
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Have a question about your order, silk care, or bridal sarees? Send us a message or reach out directly.
            </p>
          </div>

          <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr] items-start">
            {/* Send a Message Card */}
            <div className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm space-y-5">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <MessageSquare className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-serif text-lg font-bold">Send a Message</h2>
                  <p className="text-xs text-muted-foreground">
                    Fill out the form below and we will get back to you shortly.
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">Your Name</label>
                    <Input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Enter your name"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">Email Address</label>
                    <Input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter your email"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Subject / Order ID (Optional)
                  </label>
                  <Input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g. Order #12345 or Silk Care Inquiry"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Message</label>
                  <Textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="How can we help you today?"
                    rows={4}
                  />
                </div>

                <Button type="submit" disabled={sending} className="w-full sm:w-auto px-8 rounded-xl">
                  {sending ? "Sending..." : "Send Message"}
                </Button>
              </form>
            </div>

            {/* Right Column: Direct Contact & Quick Help */}
            <div className="space-y-5">
              <div className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm space-y-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <HeadphonesIcon className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-serif text-lg font-bold">Direct Contact</h2>
                    <p className="text-xs text-muted-foreground">Reach our concierge team directly</p>
                  </div>
                </div>

                <div className="divide-y divide-border/60">
                  <a
                    href="mailto:info@savitrisaree.com"
                    className="flex items-center gap-3.5 py-3 hover:opacity-80 transition-opacity"
                  >
                    <div className="h-9 w-9 rounded-xl bg-secondary/15 text-primary flex items-center justify-center shrink-0">
                      <Mail className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Email Us
                      </p>
                      <p className="text-sm font-medium text-foreground break-all">
                        info@savitrisaree.com
                      </p>
                    </div>
                  </a>

                  <a
                    href="tel:+919876543210"
                    className="flex items-center gap-3.5 py-3 hover:opacity-80 transition-opacity"
                  >
                    <div className="h-9 w-9 rounded-xl bg-secondary/15 text-primary flex items-center justify-center shrink-0">
                      <Phone className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Call / WhatsApp
                      </p>
                      <p className="text-sm font-medium text-foreground">+91 98765 43210</p>
                    </div>
                  </a>

                  <div className="flex items-center gap-3.5 pt-3">
                    <div className="h-9 w-9 rounded-xl bg-secondary/15 text-primary flex items-center justify-center shrink-0">
                      <Clock className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Working Hours
                      </p>
                      <p className="text-sm font-medium text-foreground">
                        Mon – Sat: 10:00 AM – 7:00 PM
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm space-y-3">
                <h2 className="font-serif text-lg font-bold">Quick Help</h2>
                <div className="space-y-2">
                  <Link
                    to="/track-order"
                    className="flex items-center justify-between rounded-xl border border-border/70 px-4 py-2.5 text-sm font-medium hover:bg-muted/50 transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <Truck className="h-4 w-4 text-primary" />
                      Track Your Order
                    </span>
                    <ChevronRight className="h-4 w-4 opacity-60" />
                  </Link>
                  <Link
                    to="/pages/returns-policy"
                    className="flex items-center justify-between rounded-xl border border-border/70 px-4 py-2.5 text-sm font-medium hover:bg-muted/50 transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <RotateCcw className="h-4 w-4 text-primary" />
                      Returns &amp; Exchange Policy
                    </span>
                    <ChevronRight className="h-4 w-4 opacity-60" />
                  </Link>
                  <Link
                    to="/pages/terms-conditions"
                    className="flex items-center justify-between rounded-xl border border-border/70 px-4 py-2.5 text-sm font-medium hover:bg-muted/50 transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <ShieldCheck className="h-4 w-4 text-primary" />
                      Terms &amp; Conditions
                    </span>
                    <ChevronRight className="h-4 w-4 opacity-60" />
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {isLoggedIn && (
            <div className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif text-lg font-bold">Your Support Messages</h2>
                  <p className="text-xs text-muted-foreground">
                    View replies from our support team and send follow-ups
                  </p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={loadMyTickets} disabled={loadingTickets}>
                  Refresh
                </Button>
              </div>

              {loadingTickets && tickets.length === 0 ? (
                <p className="text-sm text-muted-foreground">Loading your messages...</p>
              ) : tickets.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  You haven&apos;t sent any support messages yet.
                </p>
              ) : (
                <div className="space-y-4">
                  {tickets.map((t) => (
                    <div key={t.id} className="rounded-xl border border-border/70 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-sm">{t.subject || "General Inquiry"}</p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(t.createdAt).toLocaleString()}
                          </p>
                        </div>
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                            t.status === "replied"
                              ? "bg-green-100 text-green-700"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {t.status === "replied" ? "Replied" : "Open"}
                        </span>
                      </div>

                      <div className="rounded-lg bg-muted/40 p-3 text-sm">{t.message}</div>

                      {Array.isArray(t.replies) && t.replies.length > 0 && (
                        <div className="space-y-2 pl-3 border-l-2 border-primary/30">
                          {t.replies.map((r) => (
                            <div
                              key={r.id}
                              className={`rounded-lg p-3 text-sm ${
                                r.sender === "admin"
                                  ? "bg-primary/5 border border-primary/15"
                                  : "bg-muted/40"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 mb-1">
                                <span className="text-xs font-semibold text-primary">
                                  {r.sender === "admin" ? "Savitri Support" : "You"}
                                </span>
                                <span className="text-[11px] text-muted-foreground">
                                  {new Date(r.createdAt).toLocaleString()}
                                </span>
                              </div>
                              <p>{r.message}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex gap-2 pt-1">
                        <Input
                          value={followUpText[t.id] || ""}
                          onChange={(e) =>
                            setFollowUpText((prev) => ({ ...prev, [t.id]: e.target.value }))
                          }
                          placeholder="Write a follow-up message..."
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleFollowUp(t.id);
                            }
                          }}
                        />
                        <Button
                          type="button"
                          size="sm"
                          disabled={sendingFollowUp[t.id] || !(followUpText[t.id] || "").trim()}
                          onClick={() => handleFollowUp(t.id)}
                          className="shrink-0"
                        >
                          <Send className="h-3.5 w-3.5 mr-1.5" />
                          Send
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CustomerSupport;
