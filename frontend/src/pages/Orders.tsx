import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { authFetch, getToken } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";

type Progress = { placed?: number; dispatched?: number; in_transit?: number; out_for_delivery?: number; delivered?: number };
type Item = { productId: string; trackingId?: string; name: string; image?: string; quantity: number; price?: number; progress?: Progress };
type Order = { id: string; trackingId?: string; items: Item[]; status: string; createdAt: number };

function itemStatus(progress?: Progress): string {
  const stages = ["placed", "dispatched", "in_transit", "out_for_delivery", "delivered"] as const;
  for (let i = stages.length - 1; i >= 0; i--) {
    if (progress?.[stages[i]]) return stages[i];
  }
  return "placed";
}

const Orders = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    (async () => {
      try {
        if (!getToken()) { setLoading(false); return; }
        const res = await authFetch("/api/orders");
        if (!res.ok) throw new Error(String(res.status));
        setOrders(await res.json());
      } catch (e) {
        const code = Number((e as Error)?.message || 0);
        if (code === 401) {
          document.body.setAttribute("data-orders-error", "Login to view your orders");
        }
      } finally { setLoading(false); }
    })();
  }, []);
  if (loading) return (<div className="container px-4 py-16"><p>Loading…</p></div>);
  if (!orders.length) return (
    <div className="container px-4 py-16">
      <div className="max-w-2xl mx-auto text-center space-y-6">
        <h1 className="font-serif text-3xl md:text-4xl font-bold">My Orders</h1>
        <p className="text-muted-foreground">No orders yet</p>
        <a href="/products" className="inline-block">
          <button className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">Start Shopping</button>
        </a>
      </div>
    </div>
  );
  return (
    <div className="container px-4 py-16">
      <h1 className="font-serif text-3xl md:text-4xl font-bold mb-6">My Orders</h1>
      <div className="space-y-4">
        {orders.map((o) => {
          const total = (o.items || []).reduce((sum, it) => sum + (Number(it.price || 0) * Number(it.quantity || 0)), 0);
          const items = o.items || [];
          return (
            <div key={o.id} className="border rounded-lg p-4">
              <div>
                <div className="font-semibold" title={o.id}>Order #{String(o.id).slice(0, 8).toUpperCase()}</div>
                <div className="text-sm text-muted-foreground mt-1">{new Date(o.createdAt || Date.now()).toLocaleString()}</div>
              </div>
              <div className="mt-3 space-y-2">
                {items.map((it) => (
                  <div key={it.productId} className="flex items-center gap-3 rounded border bg-muted/30 px-3 py-2 text-sm">
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-md border">
                      <img
                        src={(it.image && !String(it.image).startsWith("blob:")) ? it.image : "/placeholder.svg"}
                        alt={it.name}
                        className="h-full w-full object-cover"
                        onError={(e) => { (e.target as HTMLImageElement).src = "/placeholder.svg"; }}
                      />
                    </div>
                    <div className="flex flex-1 flex-wrap items-center justify-between gap-2 min-w-0">
                      <Link to={`/product/${encodeURIComponent(it.productId)}`} className="font-medium hover:text-primary transition-colors break-words">
                        {it.name}
                      </Link>
                      <span className="text-muted-foreground">Qty: {it.quantity}</span>
                      {it.trackingId ? (
                        <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span>Tracking: <span className="font-mono font-semibold">{it.trackingId}</span></span>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 min-h-[28px] px-2 text-xs shrink-0"
                            onClick={() => {
                              navigator.clipboard.writeText(it.trackingId!);
                              toast.success("Tracking ID copied");
                            }}
                          >
                            Copy
                          </Button>
                        </span>
                      ) : (
                        <span className="text-muted-foreground text-xs">No tracking ID</span>
                      )}
                      <span className="capitalize text-muted-foreground">{itemStatus(it.progress).replace(/_/g, " ")}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-center gap-2">
                <a href={`/order/${o.id}`} className="inline-block">
                  <Button variant="outline" size="sm">View details / Track</Button>
                </a>
                <div className="ml-auto font-semibold">₹{total.toLocaleString()}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Orders;