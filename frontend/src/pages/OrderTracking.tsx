import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, ImagePlus, Star, CheckCircle2, Circle, ChevronDown, ChevronUp } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "@/components/ui/sonner";
import { authFetch, getRole } from "@/lib/auth";

type ProgressT = { placed?: number; dispatched?: number; in_transit?: number; out_for_delivery?: number; delivered?: number };
type Item = { productId: string; trackingId?: string; name: string; image?: string; quantity: number; price?: number; progress?: ProgressT };
type ShippingAddr = { first?: string; last?: string; email?: string; phone?: string; address?: string; state?: string; city?: string; pincode?: string; postalCode?: string };
type Shipping = {
  address?: ShippingAddr;
  payment?: string;
  subtotal?: number;
  shipping?: number;
  tax?: number;
  total?: number;
  first?: string;
  last?: string;
  email?: string;
  phone?: string;
  city?: string;
  state?: string;
  pincode?: string;
  postalCode?: string;
} | null;
type Order = { id: string; trackingId?: string; user?: string; items: Item[]; status: string; createdAt: number; shipping?: Shipping };

const stages = ["placed", "dispatched", "in_transit", "out_for_delivery", "delivered"] as const;

const OrderTracking = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const role = getRole();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});
  useEffect(() => {
    (async () => {
      try {
        const url = role === "admin" ? `/api/admin/orders/${id}` : `/api/orders/${id}`;
        const res = await authFetch(url);
        if (!res.ok) throw new Error(String(res.status));
        setOrder(await res.json());
      } catch (e) {
        const code = Number((e as Error)?.message || 0);
        if (code === 401) setError("Login required to view this order");
        else if (code === 404) setError("Order not found");
        else setError("Unable to load order");
      }
    })();
  }, [id, role]);

  const percent = 0;

  const escapeHtml = (str: unknown): string =>
    String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const downloadInvoice = () => {
    if (!order) return;
    const w = window.open("", "_blank", "noopener,noreferrer");
    if (!w) return;
    w.opener = null;
    const invSubtotal = (order.items || []).reduce((s, it) => s + Number(it.price || 0) * Number(it.quantity || 0), 0);
    const sh = order.shipping as { shipping?: number; tax?: number; total?: number } | null | undefined;
    const total = sh?.total ?? (invSubtotal + (sh?.shipping ?? 0) + (sh?.tax ?? 0));
    const styles = `
      body{font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;padding:24px;color:#111}
      h1{font-size:20px;margin:0 0 12px}
      .meta{display:flex;justify-content:space-between;margin-bottom:16px;font-size:12px;color:#555}
      table{width:100%;border-collapse:collapse;margin-top:12px}
      th,td{border:1px solid #e5e7eb;padding:8px;font-size:12px;text-align:left}
      tfoot td{font-weight:600}
    `;
    const rows = (order.items || []).map((it) => `<tr><td>${escapeHtml(it.name)}</td><td>${escapeHtml(Number(it.quantity || 0))}</td><td>₹${escapeHtml(Number(it.price||0).toLocaleString())}</td><td>₹${escapeHtml((Number(it.price||0)*Number(it.quantity||0)).toLocaleString())}</td></tr>`).join("");
    const html = `<!doctype html><html><head><meta charset='utf-8'><title>Invoice ${escapeHtml(order.id)}</title><style>${styles}</style></head><body>
      <h1>Invoice #${escapeHtml(order.id)}</h1>
      <div class='meta'><div>Customer: ${escapeHtml(order.user || "You")}</div><div>Date: ${escapeHtml(new Date(order.createdAt||Date.now()).toLocaleString())}</div></div>
      <table><thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Amount</th></tr></thead><tbody>${rows}</tbody>
      <tfoot><tr><td colspan='3'>Total</td><td>₹${escapeHtml(total.toLocaleString())}</td></tr></tfoot></table>
    </body></html>`;
    w.document.write(html);
    w.document.close();
    w.focus();
    w.print();
  };

  if (error) {
    return (
      <div className="container px-4 py-8 text-center">
        <p className="text-destructive">{error}</p>
        <Button className="mt-4" onClick={() => navigate(-1)}>Go Back</Button>
      </div>
    );
  }
  if (!order) return (<div className="container px-4 py-8"><p>Loading...</p></div>);

  const itemsSubtotal = (order.items || []).reduce((s, it) => s + Number(it.price || 0) * Number(it.quantity || 0), 0);
  const s = order.shipping as { subtotal?: number; shipping?: number; tax?: number; total?: number } | null | undefined;
  const subtotal = s?.subtotal ?? itemsSubtotal;
  const shippingCharge = s?.shipping ?? 0;
  const taxAmount = s?.tax ?? 0;
  const total = s?.total ?? (itemsSubtotal + shippingCharge + taxAmount);

  return (
    <div className="container px-4 py-8">
      <div className="mb-5 space-y-2">
        <button
          type="button"
          onClick={() => navigate(role === "admin" ? "/admin/orders" : "/account?tab=orders")}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 -ml-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          aria-label="Back to orders"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Orders</span>
        </button>
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <h1 className="font-serif text-2xl md:text-3xl font-bold" title={order.id}>
              Order #{String(order.id).slice(0, 8).toUpperCase()}
            </h1>
            <div className="text-sm text-muted-foreground mt-1">Each item has its own tracking ID and status below.</div>
          </div>
          <div className="hidden text-sm text-muted-foreground sm:block shrink-0">
            {new Date(order.createdAt || Date.now()).toLocaleString()}
          </div>
        </div>
      </div>

      {/* Mobile: Customer & Shipping card - always visible so address is shown without expanding */}
      {(order.shipping || order.user) && (
        <div className="md:hidden border rounded-lg p-4 mb-4">
          <div className="font-semibold mb-2">Customer & Shipping</div>
          <div className="space-y-1 text-sm text-muted-foreground">
            {(() => {
              const s = order.shipping || {};
              const addr = (s as { address?: ShippingAddr }).address || (s as ShippingAddr);
              const email = addr?.email || order.user || "";
              if (email) return <div>Email: <span className="font-mono text-foreground break-all">{email}</span></div>;
              return order.user ? <div>Email: <span className="font-mono text-foreground break-all">{order.user}</span></div> : null;
            })()}
            {(() => {
              const s = order.shipping || {};
              const addr = (s as { address?: ShippingAddr }).address || (s as ShippingAddr);
              if (!addr) return null;
              const name = [addr.first, addr.last].filter(Boolean).join(" ");
              return (
                <>
                  {name ? <div>Name: {name}</div> : null}
                  {addr.phone ? <div>Phone: {addr.phone}</div> : null}
                  {addr.address ? <div>Address: {addr.address}</div> : null}
                  {addr.city || addr.state || addr.pincode ? <div>{[addr.city, addr.state, addr.pincode || (addr as { postalCode?: string }).postalCode].filter(Boolean).join(", ")}</div> : null}
                </>
              );
            })()}
            <div className="pt-2 border-t mt-2">
              <div>Amount: <span className="font-medium text-foreground">₹{total.toLocaleString()}</span></div>
              <div>Shipping: <span className="font-medium text-foreground">{shippingCharge === 0 ? "FREE" : `₹${shippingCharge.toLocaleString()}`}</span></div>
            </div>
          </div>
        </div>
      )}

      {/* Per-item details (expanded via arrow) show full customer & shipping info; no separate top summary */}
      <div className="space-y-4">
        {(order.items || []).map((it) => {
          const progress = it.progress || {};
          const maxIdx = (() => { for (let i = stages.length - 1; i >= 0; i--) { if (progress[stages[i]]) return i; } return 0; })();
          const human = (s: typeof stages[number]) => {
            switch (s) {
              case "in_transit": return "In Transit";
              case "out_for_delivery": return "Out for Delivery";
              default: return s.charAt(0).toUpperCase() + s.slice(1);
            }
          };
          const itemStatus = (() => { for (let k = stages.length - 1; k >= 0; k--) { if (progress[stages[k]]) return stages[k]; } return "placed"; })();
          const isExpanded = expandedItems[it.productId] ?? false;
          const canEdit = role === "admin";
          return (
            <div key={it.productId} className="border rounded-lg p-4">
              <div
                role="button"
                tabIndex={0}
                className="w-full text-left cursor-pointer"
                onClick={() => setExpandedItems((prev) => ({ ...prev, [it.productId]: !(prev[it.productId] ?? false) }))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setExpandedItems((prev) => ({ ...prev, [it.productId]: !(prev[it.productId] ?? false) }));
                  }
                }}
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 mb-3 min-w-0">
                <div className="flex items-start gap-2 sm:gap-3 min-w-0">
                  <Link 
                    to={`/product/${encodeURIComponent(it.productId)}`}
                    onClick={(e) => e.stopPropagation()}
                    className="hover:opacity-80 transition-opacity shrink-0 block"
                  >
                    <div className="w-16 h-16 overflow-hidden rounded-md">
                      <img src={it.image || "/placeholder.svg"} className="w-full h-full object-cover" alt={it.name} />
                    </div>
                  </Link>
                  <div className="flex-1 min-w-0 overflow-hidden">
                    <Link 
                      to={`/product/${encodeURIComponent(it.productId)}`}
                      onClick={(e) => e.stopPropagation()}
                      className="font-medium truncate hover:text-primary transition-colors block"
                    >
                      {it.name}
                    </Link>
                    <div className="text-xs text-muted-foreground space-y-0.5 mt-0.5">
                      <div className="break-all">Product ID: <span className="font-mono text-foreground">{it.productId}</span></div>
                      <div>Qty: {it.quantity}</div>
                      {it.trackingId && (
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="flex flex-wrap items-baseline gap-x-1.5 min-w-0">
                            <span className="shrink-0">Tracking ID:</span>
                            <span className="font-mono font-semibold text-foreground break-all">{it.trackingId}</span>
                          </span>
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="h-7 min-h-[28px] px-2 text-xs shrink-0" 
                            onClick={async (e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            try {
                              await navigator.clipboard.writeText(it.trackingId!);
                              toast.success("Copied to clipboard");
                            } catch (err) {
                              // Fallback for older browsers
                              const textArea = document.createElement("textarea");
                              textArea.value = it.trackingId!;
                              textArea.style.position = "fixed";
                              textArea.style.left = "-999999px";
                              textArea.style.top = "-999999px";
                              document.body.appendChild(textArea);
                              textArea.focus();
                              textArea.select();
                              try {
                                document.execCommand("copy");
                                toast.success("Copied to clipboard");
                              } catch (fallbackErr) {
                                toast.error("Failed to copy");
                              }
                              document.body.removeChild(textArea);
                            }
                          }}
                        >
                          Copy
                        </Button>
                      </div>
                    )}
                    <div>Status: <span className="font-medium capitalize">{itemStatus.replace(/_/g, " ")}</span></div>
                  </div>
                </div>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-2 flex-shrink-0 sm:ml-auto">
                  <div className="font-semibold text-sm sm:text-base break-all">₹{Number(it.price || 0) * it.quantity}</div>
                  <div className="text-muted-foreground shrink-0">
                    {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </div>
                </div>
              </div>
              </div>

              {/* Desktop / wide screens: responsive horizontal stages */}
              <div className="hidden md:flex items-center w-full mt-2 pt-3 border-t">
                {stages.map((s, i) => {
                  const done = Boolean(progress[s]);
                  const prevDone = i === 0 || Boolean(progress[stages[i - 1]]);
                  return (
                    <div
                      key={s}
                      className={`flex items-center ${i < stages.length - 1 ? "flex-1 min-w-0" : "shrink-0"}`}
                    >
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Checkbox
                          checked={done}
                          disabled={!canEdit || done || !prevDone}
                          onCheckedChange={async (checkedVal) => {
                            const checked = checkedVal === true;
                            if (!canEdit || !checked) return;
                            const optimisticTime = Date.now();
                            setOrder((prev) => {
                              if (!prev) return prev;
                              const items = prev.items.map((x) => {
                                if (x.productId !== it.productId) return x;
                                const prog = { ...(x.progress || {}) };
                                prog[s] = optimisticTime;
                                return { ...x, progress: prog };
                              });
                              let overall: string = prev.status;
                              for (let k = stages.length - 1; k >= 0; k--) {
                                if (items.some((xi) => Boolean((xi.progress || {})[stages[k]]))) { overall = stages[k]; break; }
                              }
                              return { ...prev, items, status: overall };
                            });
                            try {
                              const res = await authFetch(`/api/admin/orders/${order.id}/item/${it.productId}`, {
                                method: "PUT",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ stage: s }),
                              });
                              if (res.ok) {
                                toast(`Status updated: ${human(s)}`);
                              } else {
                                toast("Update failed; refreshing");
                                const url = role === "admin" ? `/api/admin/orders/${order.id}` : `/api/orders/${order.id}`;
                                const ref = await authFetch(url);
                                if (ref.ok) setOrder(await ref.json());
                              }
                            } catch {
                              toast("Update failed; refreshing");
                              const url = role === "admin" ? `/api/admin/orders/${order.id}` : `/api/orders/${order.id}`;
                              const ref = await authFetch(url);
                              if (ref.ok) setOrder(await ref.json());
                            }
                          }}
                        />
                        <span className="text-xs font-medium whitespace-nowrap">{human(s)}</span>
                      </div>
                      {i < stages.length - 1 && (
                        <div className={`h-[3px] flex-1 mx-2.5 rounded ${i < maxIdx ? "bg-green-600" : "bg-muted"}`} />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Desktop: expanded customer & shipping details when arrow is opened */}
              {isExpanded && (order.shipping || order.user) && (
                <div className="hidden md:block mt-3 border-t pt-3 text-sm">
                  <div className="font-semibold mb-1">Customer & Shipping</div>
                  <div className="space-y-0.5 text-muted-foreground">
                    {(() => {
                      const s = order.shipping || {};
                      const addr = (s as { address?: ShippingAddr }).address || (s as ShippingAddr);
                      const email = addr?.email || order.user || "";
                      if (email) return <div>Email: <span className="font-mono text-foreground break-all">{email}</span></div>;
                      return order.user ? <div>Email: <span className="font-mono text-foreground break-all">{order.user}</span></div> : null;
                    })()}
                    {(() => {
                      const s = order.shipping || {};
                      const addr = (s as { address?: ShippingAddr }).address || (s as ShippingAddr);
                      if (!addr) return null;
                      const name = [addr.first, addr.last].filter(Boolean).join(" ");
                      return (
                        <>
                          {name ? <div>Name: {name}</div> : null}
                          {addr.phone ? <div>Phone: {addr.phone}</div> : null}
                          {addr.address ? <div>Address: {addr.address}</div> : null}
                          {addr.city || addr.state || addr.pincode ? <div>{[addr.city, addr.state, addr.pincode || (addr as { postalCode?: string }).postalCode].filter(Boolean).join(", ")}</div> : null}
                        </>
                      );
                    })()}
                    <div className="pt-1">
                      <div>Amount: <span className="font-medium text-foreground">₹{(Number(it.price || 0) * Number(it.quantity || 0)).toLocaleString()}</span></div>
                      <div>Shipping: <span className="font-medium text-foreground">{shippingCharge === 0 ? "FREE" : `₹${shippingCharge.toLocaleString()}`}</span></div>
                    </div>
                  </div>
                </div>
              )}

              {/* Mobile: Amazon-like vertical timeline inside the card */}
              {isExpanded && (
                <div className="md:hidden mt-2">
                  <div className="relative pl-6">
                    <div className="absolute left-2 top-1 bottom-1 w-px bg-border" />
                    <div className="space-y-4">
                      {stages.map((s, i) => {
                        const done = Boolean(progress[s]);
                        const prevDone = i === 0 || Boolean(progress[stages[i - 1]]);
                        const time = progress[s] ? new Date(progress[s] as number).toLocaleString() : "";
                        return (
                          <div key={s} className="relative">
                            <div className="absolute -left-6 top-0.5">
                              {done ? (
                                <CheckCircle2 className="h-5 w-5 text-green-600 bg-background rounded-full" />
                              ) : (
                                <Circle className="h-5 w-5 text-muted-foreground bg-background rounded-full" />
                              )}
                            </div>
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <div className="text-sm font-medium">{human(s)}</div>
                                {time ? <div className="text-xs text-muted-foreground mt-0.5">{time}</div> : null}
                              </div>
                              {canEdit ? (
                                <Checkbox
                                  checked={done}
                                  disabled={done || !prevDone}
                                  onCheckedChange={async (checkedVal) => {
                                    const checked = checkedVal === true;
                                    if (!checked) return;
                                    const optimisticTime = Date.now();
                                    setOrder((prev) => {
                                      if (!prev) return prev;
                                      const items = prev.items.map((x) => {
                                        if (x.productId !== it.productId) return x;
                                        const prog = { ...(x.progress || {}) };
                                        prog[s] = optimisticTime;
                                        return { ...x, progress: prog };
                                      });
                                      let overall: string = prev.status;
                                      for (let k = stages.length - 1; k >= 0; k--) {
                                        if (items.some((xi) => Boolean((xi.progress || {})[stages[k]]))) { overall = stages[k]; break; }
                                      }
                                      return { ...prev, items, status: overall };
                                    });
                                    try {
                                      const res = await authFetch(`/api/admin/orders/${order.id}/item/${it.productId}`, {
                                        method: "PUT",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({ stage: s }),
                                      });
                                      if (res.ok) {
                                        toast(`Status updated: ${human(s)}`);
                                      } else {
                                        toast("Update failed; refreshing");
                                        const url = role === "admin" ? `/api/admin/orders/${order.id}` : `/api/orders/${order.id}`;
                                        const ref = await authFetch(url);
                                        if (ref.ok) setOrder(await ref.json());
                                      }
                                    } catch {
                                      toast("Update failed; refreshing");
                                      const url = role === "admin" ? `/api/admin/orders/${order.id}` : `/api/orders/${order.id}`;
                                      const ref = await authFetch(url);
                                      if (ref.ok) setOrder(await ref.json());
                                    }
                                  }}
                                />
                              ) : null}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
              {getRole() !== "admin" && Boolean(progress.delivered) ? (
                <ReviewBox productId={it.productId} />
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="mt-6 border rounded-lg p-4 space-y-2">
        <div className="font-semibold mb-2">Price summary</div>
        <div className="flex justify-between text-sm"><span className="text-muted-foreground">Subtotal</span><span className="font-medium">₹{subtotal.toLocaleString()}</span></div>
        <div className="flex justify-between text-sm"><span className="text-muted-foreground">Shipping</span><span className="font-medium">{shippingCharge === 0 ? "FREE" : `₹${shippingCharge.toLocaleString()}`}</span></div>
        <div className="flex justify-between text-sm"><span className="text-muted-foreground">Tax</span><span className="font-medium">₹{(taxAmount || 0).toLocaleString()}</span></div>
        <div className="flex justify-between text-base font-semibold pt-2 border-t"><span>Total</span><span>₹{total.toLocaleString()}</span></div>
      </div>
    </div>
  );
};

export default OrderTracking;

function ReviewBox({ productId }: { productId: string }) {
  const [rating, setRating] = useState<number>(0);
  const [hover, setHover] = useState<number>(0);
  const [comment, setComment] = useState("");
  const [files, setFiles] = useState<(File | null)[]>([null, null, null]);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return localStorage.getItem(`reviewed:${productId}`) === "1";
    } catch {
      return false;
    }
  });

  async function submit() {
    try {
      if (!rating || rating < 1 || rating > 5) { toast("Select rating"); return; }
      setSubmitting(true);
      let urls: string[] = [];
      const picked = files.filter(Boolean) as File[];
      if (picked.length) {
        const fd = new FormData();
        picked.forEach((f) => fd.append("files", f));
        const up = await authFetch("/api/upload-public", { method: "POST", body: fd });
        if (!up.ok) { toast("Image upload failed"); setSubmitting(false); return; }
        const j = await up.json();
        urls = Array.isArray(j?.urls) ? j.urls.slice(0, 3) : [];
      }
      const res = await authFetch(`/api/products/${productId}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment, images: urls }),
      });
      if (!res.ok) { toast("Failed to submit review"); setSubmitting(false); return; }
      toast("Review submitted");
      setSubmitted(true);
      try {
        localStorage.setItem(`reviewed:${productId}`, "1");
      } catch {
        // ignore storage errors
      }
      setRating(0); setHover(0); setComment(""); setFiles([null, null, null]);
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="mt-6 border-t pt-4">
        <div className="text-sm text-muted-foreground">Review submitted successfully</div>
      </div>
    );
  }

  return (
    <div className="mt-6 border-t pt-4">
      <div className="font-semibold mb-2">Add Review</div>
      <div className="flex items-center gap-2 mb-3">
        {[1,2,3,4,5].map((n) => (
          <button key={n} className="p-1" onMouseEnter={() => setHover(n)} onMouseLeave={() => setHover(0)} onClick={() => setRating(n)}>
            <Star className={(hover >= n || rating >= n) ? "text-amber-500" : "text-muted-foreground"} fill={(hover >= n || rating >= n) ? "currentColor" : "none"} size={20} />
          </button>
        ))}
      </div>
      <Textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Write Your Experience" className="mb-3" />
      <div className="flex items-center gap-3 mb-3">
        {files.map((f, idx) => (
          <label key={idx} className="h-14 w-14 border rounded flex items-center justify-center cursor-pointer">
            <input type="file" accept="image/*" className="hidden" onChange={(e) => {
              const file = e.target.files?.[0] || null;
              setFiles((arr) => { const next = [...arr]; next[idx] = file; return next; });
            }} />
            {f ? (
              <img
                src={URL.createObjectURL(f)}
                className="h-12 w-12 object-cover rounded"
                onClick={() => {
                  const w = window.open(URL.createObjectURL(f), "_blank", "noopener,noreferrer");
                  if (w) w.opener = null;
                }}
              />
            ) : (
              <ImagePlus className="h-5 w-5 text-muted-foreground" />
            )}
          </label>
        ))}
      </div>
      <Button disabled={submitting} onClick={submit}>Submit Review</Button>
    </div>
  );
}