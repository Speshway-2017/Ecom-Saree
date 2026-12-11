import { useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import HeroCarousel from "@/components/HeroCarousel";
import ProductCard from "@/components/ProductCard";
import { categories, leninSubcategories } from "@/data/products";
import { useQuery } from "@tanstack/react-query";
import { getProducts } from "@/lib/api";
import type { Product } from "@/types/product";
import { Button } from "@/components/ui/button";
import { useQuery as useQueryRQ } from "@tanstack/react-query";
import { apiBase, authFetch, getToken } from "@/lib/auth";

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "Good Morning";
  if (hour >= 12 && hour < 17) return "Good Afternoon";
  if (hour >= 17 && hour < 21) return "Good Evening";
  return "Good Night";
}

const Home = () => {
  const { data } = useQuery<Product[]>({
    queryKey: ["products"],
    queryFn: getProducts,
    refetchInterval: 10000,
    refetchOnWindowFocus: true,
  });
  const bestsellersScrollRef = useRef<HTMLDivElement>(null);
  const { data: banners = [] } = useQueryRQ<string[]>({
    queryKey: ["banners"],
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      try {
        const res = await fetch(`${apiBase}/api/banners`);
        if (!res.ok) return [];
        const d = await res.json();
        return Array.isArray(d) ? d : [];
      } catch {
        return [];
      }
    },
  });
  const { data: bestsellers = [] } = useQueryRQ<Product[]>({
    queryKey: ["bestsellers"],
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      try {
        const res = await fetch(`${apiBase}/api/bestsellers`, { headers: {} });
        if (!res.ok) return [];
        const d = await res.json();
        return Array.isArray(d) ? d : [];
      } catch {
        return [];
      }
    },
  });
  const { data: featured = [] } = useQueryRQ<Product[]>({
    queryKey: ["featured"],
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      try {
        const res = await fetch(`${apiBase}/api/featured`, { headers: {} });
        if (!res.ok) return [];
        const d = await res.json();
        return Array.isArray(d) ? d : [];
      } catch {
        return [];
      }
    },
  });
  const hasToken = Boolean(getToken());
  const { data: me } = useQueryRQ<{ name?: string | null }>({
    queryKey: ["home-greeting-user"],
    queryFn: async () => {
      const res = await authFetch("/api/auth/me");
      if (!res.ok) return {};
      return res.json();
    },
    enabled: hasToken,
  });
  const greetingText = getTimeGreeting();
  const trimmedName = (me?.name || "").trim();
  const firstName = trimmedName.split(/\s+/)[0];
  const initials = firstName ? firstName.slice(0, 1).toUpperCase() : "S";

  return (
    <div className="min-h-screen bg-background">
      <div className="md:hidden px-4 pt-3 pb-1">
        <div className="rounded-2xl border border-secondary/40 bg-gradient-to-br from-[#5C1724] to-[#3E0F18] px-4 py-3.5 shadow-md flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="h-[2px] w-4 bg-secondary inline-block" />
              <span className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-secondary">
                Savitri Saree Mandir
              </span>
            </div>
            <p className="font-serif text-lg font-bold text-white truncate">
              {firstName || "Welcome"}
            </p>
            <p className="text-xs font-semibold text-secondary mt-0.5">
              {greetingText}
            </p>
            <p className="text-[11px] text-white/75 mt-1 truncate">
              Handcrafted silk &amp; heirloom weaves curated for you
            </p>
          </div>
          {firstName && (
            <div className="h-11 w-11 rounded-full bg-white/10 border border-secondary/60 flex items-center justify-center shrink-0">
              <span className="font-serif text-base font-bold text-secondary">
                {initials}
              </span>
            </div>
          )}
        </div>
      </div>

      <HeroCarousel />

      {/* Categories Tiles */}
      <CategoryTilesSection />

      {/* Featured Products */}
      {featured.length > 0 && (
        <section className="py-6 md:py-9">
          <div className="container px-4">
            <div className="flex items-center justify-between mb-4 md:mb-8">
              <h2 className="font-serif text-2xl md:text-4xl font-bold">
                Featured Collection
              </h2>
              <Link to="/products" className="group">
                <Button variant="ghost" size="sm" className="md:size-default gap-1.5 px-2.5 font-semibold text-primary hover:bg-primary/5 hover:text-primary">
                  <span>View All</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Button>
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 md:gap-4">
              {featured.filter(p => p && p.id).slice(0, 5).map((product, i) => (
                <div key={product.id} className={i === 4 ? "hidden md:block" : ""}>
                  <ProductCard product={product} compact />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {banners.length > 0 && (
        <section className="py-3 md:py-5 px-4 md:px-0 w-full md:w-screen md:ml-[calc(-50vw+50%)] md:mr-[calc(-50vw+50%)]">
          <div className="w-full md:aspect-[16/5] md:min-h-[200px] overflow-hidden rounded-xl md:rounded-none shadow-sm md:shadow-none bg-background">
            <img
              src={banners[0]}
              alt="Banner"
              className="w-full h-auto md:h-full md:object-cover md:object-center block"
            />
          </div>
        </section>
      )}

      {bestsellers.length > 0 && (
        <section className="py-6 md:py-9">
          <div className="container px-4">
            <div className="flex items-center justify-between mb-4 md:mb-8">
              <h2 className="font-serif text-2xl md:text-4xl font-bold">Bestsellers</h2>
              <Link to="/products?category=bestsellers" className="group">
                <Button variant="ghost" size="sm" className="md:size-default gap-1.5 px-2.5 font-semibold text-primary hover:bg-primary/5 hover:text-primary">
                  <span>View All</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Button>
              </Link>
            </div>
            {(() => {
              const display = bestsellers.filter((p) => p && p.id).slice(0, 8);
              return (
                <>
                  {/* Mobile: horizontal slider like category tiles */}
                  <div className="md:hidden relative">
                    <div
                      className="overflow-x-auto overflow-y-hidden scroll-smooth snap-x snap-mandatory scrollbar-hide flex gap-3"
                      ref={bestsellersScrollRef}
                    >
                      {display.map((product) => (
                        <div key={product.id} className="snap-start shrink-0 w-[calc(50%-6px)] min-w-0">
                          <ProductCard product={product} compact />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Desktop/tablet: keep grid */}
                  <div className="hidden md:grid grid-cols-3 lg:grid-cols-5 gap-3 md:gap-4">
                    {display.slice(0, 5).map((product) => (
                      <ProductCard key={product.id} product={product} compact />
                    ))}
                  </div>
                </>
              );
            })()}
          </div>
        </section>
      )}

      {/* Editorial Section - Desktop (original website) */}
      <section className="hidden md:block py-12 bg-gradient-to-b from-[#FAF5EC] via-[#F5EDE0] to-[#FAF5EC] border-y border-border/60 text-foreground">
        <div className="container px-4">
          <div className="max-w-3xl mx-auto text-center space-y-6">
            <h2 className="font-serif text-4xl font-bold text-primary">
              Crafted with Tradition
            </h2>
            <p className="text-lg text-muted-foreground leading-relaxed">
              Each saree in our collection is a masterpiece, handwoven by skilled artisans
              using time-honored techniques passed down through generations. Experience the
              perfect blend of heritage and contemporary elegance.
            </p>
            <Link to="/pages/about-us">
              <Button size="lg" className="mt-4 rounded-xl px-7 font-semibold">
                Learn Our Story
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Home;

function CategoryTilesSection() {
  const categoryScrollRef = useRef<HTMLDivElement>(null);
  const { data: tiles = [] } = useQueryRQ<{ category: string; image: string; position?: number }[]>({
    queryKey: ["category-tiles"],
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      try {
        const res = await fetch(`${apiBase}/api/category-tiles`);
        if (!res.ok) return [];
        const d = await res.json();
        return Array.isArray(d) ? d : [];
      } catch {
        return [];
      }
    },
  });
  if (!tiles.length) return null;
  const displayTiles = tiles.slice(0, 6);
  return (
    <section className="py-6 md:py-9 bg-background">
      <div className="container px-0 md:px-4">
        <div className="flex items-center justify-between mb-4 md:mb-8 px-4 md:px-0">
          <h2 className="font-serif text-2xl md:text-4xl font-bold">Shop by Category</h2>
          {displayTiles.length > 2 && (
            <div className="flex items-center gap-1.5 md:hidden">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Scroll categories left"
                className="h-8 w-8 rounded-full border-primary/30 hover:bg-primary/10 hover:text-primary"
                onClick={() => categoryScrollRef.current?.scrollBy({ left: -(categoryScrollRef.current.clientWidth + 12), behavior: "smooth" })}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Scroll categories right"
                className="h-8 w-8 rounded-full border-primary/30 hover:bg-primary/10 hover:text-primary"
                onClick={() => categoryScrollRef.current?.scrollBy({ left: categoryScrollRef.current.clientWidth + 12, behavior: "smooth" })}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
        <div className="md:hidden px-4">
          <div
            ref={categoryScrollRef}
            className="flex gap-3 overflow-x-auto overflow-y-hidden scroll-smooth snap-x snap-mandatory touch-pan-x scrollbar-hide"
          >
            {displayTiles.map((t) => (
              <Link
                key={t.category}
                to={`/products?category=${encodeURIComponent(t.category.toLowerCase())}`}
                className="group block w-[calc(50%-6px)] shrink-0 snap-start min-w-0"
              >
                <div className="relative rounded-2xl overflow-hidden border border-border/60 hover:border-secondary/60 bg-card shadow-sm transition-all duration-300 min-w-0">
                  <div className="aspect-[3/4] w-full bg-muted/20 overflow-hidden">
                    <img
                      src={t.image || "/placeholder.svg"}
                      alt={t.category}
                      className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1A0A0D]/90 via-[#1A0A0D]/25 to-transparent pointer-events-none" />
                  <div className="absolute inset-x-0 bottom-0 p-3 min-w-0">
                    <div className="w-5 h-0.5 bg-secondary mb-1.5 rounded-full" />
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-serif text-sm font-semibold text-white truncate">
                        {t.category}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-secondary shrink-0 transition-transform duration-300 group-hover:translate-x-0.5" />
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
        <div className="hidden md:grid grid-cols-6 gap-4">
          {displayTiles.map((t) => (
            <Link key={t.category} to={`/products?category=${encodeURIComponent(t.category.toLowerCase())}`} className="group block min-w-0">
              <div className="relative rounded-2xl overflow-hidden border border-border/60 hover:border-secondary/60 bg-card shadow-sm hover:shadow-md transition-all duration-300 min-w-0">
                <div className="aspect-[3/4] w-full bg-muted/20 overflow-hidden">
                  <img
                    src={t.image || "/placeholder.svg"}
                    alt={t.category}
                    className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-[#1A0A0D]/90 via-[#1A0A0D]/25 to-transparent pointer-events-none" />
                <div className="absolute inset-x-0 bottom-0 p-3.5 min-w-0">
                  <div className="w-5 h-0.5 bg-secondary mb-1.5 rounded-full transition-all duration-300 group-hover:w-8" />
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-serif text-base font-semibold text-white truncate">
                      {t.category}
                    </span>
                    <ChevronRight className="h-4 w-4 text-secondary shrink-0 transition-transform duration-300 group-hover:translate-x-0.5" />
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
