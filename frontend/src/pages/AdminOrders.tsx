import { useMemo, useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchInput } from "@/components/SearchInput";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { authFetch, getRole, getToken } from "@/lib/auth";

type Progress = { placed?: number; dispatched?: number; in_transit?: number; out_for_delivery?: number; delivered?: number };
type OrderItem = { productId: string; quantity: number; price?: number; name?: string; image?: string; progress?: Progress };
type Order = { id: string; trackingId?: string; user: string; items: OrderItem[]; status: string; createdAt: number };

const AdminOrders = () => {
  const qc = useQueryClient();
  const [role, setRole] = useState<string | null>(getRole());
  const [isChecking, setIsChecking] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const navigate = useNavigate();
  
  useEffect(() => {
    const checkAuth = async () => {
      const token = getToken();
      if (!token) {
        navigate("/login");
        return;
      }
      
      // Check localStorage first - if admin, allow immediately
      const currentRole = getRole();
      if (currentRole === "admin") {
        setIsAuthorized(true);
        setIsChecking(false);
      }
      
      // Verify with backend in background
      try {
        const res = await authFetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          const backendRole = data.role || data.user?.role || null;
          if (backendRole && backendRole !== "undefined") {
            localStorage.setItem("auth_role", backendRole);
            setRole(backendRole);
            if (backendRole === "admin") {
              setIsAuthorized(true);
            } else {
              navigate("/login");
            }
          }
        }
        setIsChecking(false);
        try {
          localStorage.setItem("admin_last_seen_orders_ts", String(Date.now()));
          window.dispatchEvent(new Event("orders:update"));
        } catch (e) { void e; }
      } catch (e) {
        // If API fails but we have admin in localStorage, allow access
        if (currentRole === "admin") {
          setIsAuthorized(true);
        }
        setIsChecking(false);
        try {
          localStorage.setItem("admin_last_seen_orders_ts", String(Date.now()));
          window.dispatchEvent(new Event("orders:update"));
        } catch (e) { void e; }
      }
    };
    
    checkAuth();
  }, [navigate]);

  // Check authorization
  const currentRole = getRole();
  const hasToken = getToken();
  const isAdmin = currentRole === "admin" || isAuthorized;

  const { data: orders = [], error, isLoading, refetch } = useQuery<Order[]>({
    queryKey: ["admin-orders"],
    enabled: Boolean(hasToken && isAdmin),
    retry: 2,
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const res = await authFetch("/api/admin/orders", { cache: "no-store" });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          throw new Error("Unauthorized");
        }
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Failed to load (${res.status})`);
      }
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    },
  });
  const [search, setSearch] = useState("");
  const itemStageMutation = useMutation({
    mutationFn: async ({ id, pid, stage }: { id: string; pid: string; stage: keyof Progress }) => {
      const res = await authFetch(`/api/admin/orders/${id}/item/${pid}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage }) });
      if (!res.ok) throw new Error("Update failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-orders"] });
      qc.refetchQueries({ queryKey: ["admin-orders"] });
    },
  });
  const PER_PAGE = 100;
  const [currentPage, setCurrentPage] = useState(1);

  const filtered = useMemo(() => {
    return (orders || []).filter((o) => {
      const q = search?.trim().toLowerCase() || "";
      return !q || (
        o.user?.toLowerCase().includes(q) ||
        o.id?.toLowerCase().includes(q) ||
        (o.trackingId != null && String(o.trackingId).toLowerCase().includes(q))
      );
    });
  }, [orders, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const paginatedOrders = useMemo(() => {
    const start = (currentPage - 1) * PER_PAGE;
    return filtered.slice(start, start + PER_PAGE);
  }, [filtered, currentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(1);
  }, [currentPage, totalPages]);

  // Google-style page numbers: 1 ... 4 5 [6] 7 8 ... 20
  const pageNumbers = useMemo(() => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
    const pages: (number | "ellipsis")[] = [];
    pages.push(1);
    const left = Math.max(2, currentPage - 2);
    const right = Math.min(totalPages - 1, currentPage + 2);
    if (left > 2) pages.push("ellipsis");
    for (let i = left; i <= right; i++) pages.push(i);
    if (right < totalPages - 1) pages.push("ellipsis");
    if (totalPages > 1) pages.push(totalPages);
    return pages;
  }, [currentPage, totalPages]);

  // Show loading while checking (only if we don't have admin role)
  if (isChecking && !isAdmin) {
    return (
      <div className="container px-4 py-16 text-center">
        <p>Verifying admin access...</p>
      </div>
    );
  }

  if (!hasToken) {
    return (
      <div className="container px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold">Not Authenticated</h1>
        <p>Please log in to access orders.</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="container px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold">Access Denied</h1>
        <p>You need admin privileges to access this page.</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-full px-4 md:px-6 py-6 md:py-8 overflow-x-hidden">
      <div className="flex flex-col gap-4 mb-6">
        <div className="flex items-center justify-between gap-2">
          <h1 className="font-serif text-2xl md:text-4xl font-bold">Orders</h1>
        </div>
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by ID, Tracking ID or Email"
          className="w-full sm:w-[220px] md:w-[240px]"
        />
      </div>

      {isLoading ? (
        <div className="text-center py-12"><p>Loading orders…</p></div>
      ) : error ? (
        <div className="text-center py-16">
          <h2 className="font-serif text-2xl font-bold mb-2">
            {error.message === "Unauthorized" ? "Access Restricted" : "Unable to Load Orders"}
          </h2>
          <p className="mb-4 text-muted-foreground">{String(error.message || "Failed to load orders")}</p>
          <div className="flex items-center justify-center gap-3">
            {error.message === "Unauthorized" || role !== "admin" ? (
              <Button asChild>
                <a href="/login?redirect=/admin/orders">Login as Admin</a>
              </Button>
            ) : (
              <Button type="button" onClick={() => refetch()}>
                Retry
              </Button>
            )}
          </div>
        </div>
      ) : !filtered.length ? (
        <div className="text-center py-12">
          <p className="text-muted-foreground">No orders found</p>
          <p className="text-xs text-muted-foreground mt-2">Orders count: {(orders || []).length}</p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="text-sm text-muted-foreground">
              Showing {filtered.length === 0 ? 0 : (currentPage - 1) * PER_PAGE + 1}–{Math.min(currentPage * PER_PAGE, filtered.length)} of {filtered.length} order(s)
            </div>
            {totalPages > 1 && (
              <div className="flex items-center gap-1 flex-wrap">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage <= 1}
                >
                  Previous
                </Button>
                {pageNumbers.map((p, i) =>
                  p === "ellipsis" ? (
                    <span key={`ellipsis-${i}`} className="px-2 text-muted-foreground">…</span>
                  ) : (
                    <Button
                      key={p}
                      variant={currentPage === p ? "default" : "outline"}
                      size="sm"
                      className="min-w-[36px]"
                      onClick={() => setCurrentPage(p)}
                    >
                      {p}
                    </Button>
                  )
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage >= totalPages}
                >
                  Next
                </Button>
              </div>
            )}
          </div>
          <div className="rounded-2xl border border-border/80 bg-card shadow-sm overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[150px] text-left">Order ID</TableHead>
                <TableHead className="w-[150px] text-left">Tracking ID</TableHead>
                <TableHead className="text-left">User</TableHead>
                <TableHead className="w-[130px] text-left">Date</TableHead>
                <TableHead className="w-[80px] text-center">Items</TableHead>
                <TableHead className="w-[120px] text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedOrders.map((o) => {
                const total = (o.items || []).reduce((sum, it) => sum + (Number(it.price || 0) * Number(it.quantity || 0)), 0);
                return (
                  <TableRow
                    key={o.id}
                    onClick={() => navigate(`/order/${encodeURIComponent(o.id)}`)}
                    className="cursor-pointer hover:bg-muted/40 transition-colors"
                  >
                    <TableCell className="w-[150px] font-mono text-xs max-w-[150px] truncate" title={o.id}>{o.id}</TableCell>
                    <TableCell className="w-[150px] whitespace-nowrap">
                      {o.trackingId ? (
                        <span className="font-mono text-xs font-semibold">{o.trackingId}</span>
                      ) : (
                        <span className="text-muted-foreground text-xs">N/A</span>
                      )}
                    </TableCell>
                    <TableCell className="max-w-[220px] truncate text-sm" title={o.user}>{o.user}</TableCell>
                    <TableCell className="w-[130px] whitespace-nowrap text-xs text-muted-foreground">
                      {new Date(o.createdAt || Date.now()).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                    </TableCell>
                    <TableCell className="w-[80px] text-center text-sm tabular-nums">{o.items?.length || 0}</TableCell>
                    <TableCell className="w-[120px] text-right font-semibold tabular-nums whitespace-nowrap">₹{total.toLocaleString()}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          </div>
          {/* secondary card container removed as requested */}
        </div>
      )}
    </div>
  );
};

export default AdminOrders;