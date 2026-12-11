import { useState } from "react";
import { Mail, Phone, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/sonner";
import { apiBase, authFetch, getToken } from "@/lib/auth";

const ContactUs = () => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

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
      setName("");
      setEmail("");
      setSubject("");
      setMessage("");
    } catch {
      toast.error("Unable to connect to server.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="py-10 md:py-14 space-y-10 max-w-5xl mx-auto">
      {/* Header */}
      <section className="text-center space-y-3 max-w-xl mx-auto">
        <h1 className="font-serif text-4xl sm:text-5xl font-normal uppercase tracking-wide text-foreground">
          CONTACT US
        </h1>
        <div className="w-12 h-0.5 bg-secondary mx-auto" />
        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed pt-1">
          Have a question about your order, silk care, or bridal sarees? Send us a message or reach out directly.
        </p>
      </section>

      {/* 3 Contact Info Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <a
          href="mailto:info@savitrisareemandir.com"
          className="flex items-center gap-4 rounded-xl border bg-card p-5 shadow-sm hover:shadow-md transition-shadow"
        >
          <div className="h-11 w-11 rounded-xl bg-secondary/15 text-primary flex items-center justify-center shrink-0">
            <Mail className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
              EMAIL US
            </p>
            <p className="text-sm font-semibold text-foreground truncate">
              INFO@SAVITRISAREE.COM
            </p>
          </div>
        </a>

        <a
          href="tel:+919876543210"
          className="flex items-center gap-4 rounded-xl border bg-card p-5 shadow-sm hover:shadow-md transition-shadow"
        >
          <div className="h-11 w-11 rounded-xl bg-secondary/15 text-primary flex items-center justify-center shrink-0">
            <Phone className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
              CALL / WHATSAPP
            </p>
            <p className="text-sm font-semibold text-foreground">
              +91 98765 43210
            </p>
          </div>
        </a>

        <div className="flex items-center gap-4 rounded-xl border bg-card p-5 shadow-sm">
          <div className="h-11 w-11 rounded-xl bg-secondary/15 text-primary flex items-center justify-center shrink-0">
            <Clock className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
              WORKING HOURS
            </p>
            <p className="text-sm font-semibold text-foreground">
              MON – SAT: 10AM – 7PM
            </p>
          </div>
        </div>
      </section>

      {/* Send a Message Card */}
      <section className="max-w-3xl mx-auto w-full rounded-2xl border bg-card p-6 sm:p-8 shadow-sm space-y-6">
        <div className="space-y-1">
          <h2 className="font-serif text-2xl sm:text-3xl font-normal uppercase tracking-wide text-foreground">
            SEND A MESSAGE
          </h2>
          <p className="text-sm text-muted-foreground">
            Fill out the form below and we will get back to you shortly.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                YOUR NAME
              </label>
              <Input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your name"
                className="h-11 bg-background"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                EMAIL ADDRESS
              </label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="h-11 bg-background"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              SUBJECT
            </label>
            <Input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="What is this regarding?"
              className="h-11 bg-background"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              MESSAGE
            </label>
            <Textarea
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tell us how we can help you..."
              className="bg-background"
            />
          </div>

          <Button type="submit" className="w-full h-11 rounded-xl font-semibold">
            Send Message
          </Button>
        </form>
      </section>
    </div>
  );
};

export default ContactUs;
