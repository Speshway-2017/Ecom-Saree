import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ListFilter, X, SearchX, PackageSearch, Search, ChevronLeft, ChevronRight } from "lucide-react";
import ProductCard from "@/components/ProductCard";
import { useQuery } from "@tanstack/react-query";
import { getProducts } from "@/lib/api";
import type { Product } from "@/types/product";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchInput } from "@/components/SearchInput";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { apiBase } from "@/lib/auth";
import { useIsMobile } from "@/hooks/use-mobile";

function FiltersPanel({
  priceRange,
  setPriceRange,
  maxPrice,
  selectedCategories,
  setSelectedCategories,
  selectedSubcategories,
  setSelectedSubcategories,
  categoriesData,
  subsByCat,
  sortBy,
  setSortBy,
}: {
  priceRange: [number, number];
  setPriceRange: (v: [number, number]) => void;
  maxPrice: number;
  selectedCategories: string[];
  setSelectedCategories: (v: string[]) => void;
  selectedSubcategories: string[];
  setSelectedSubcategories: (v: string[]) => void;
  categoriesData: string[];
  subsByCat: Record<string, string[]>;
  sortBy?: string;
  setSortBy?: (v: string) => void;
}) {
  const handleCategoryToggle = (category: string, checked: boolean) => {
    if (checked) {
      setSelectedCategories([...selectedCategories, category]);
    } else {
      setSelectedCategories(selectedCategories.filter((c) => c !== category));
      // Also remove subcategories of this category
      const subsToRemove = subsByCat[category] || [];
      setSelectedSubcategories(selectedSubcategories.filter((s) => !subsToRemove.includes(s)));
    }
  };

  const handleSubcategoryToggle = (subcategory: string, checked: boolean) => {
    if (checked) {
      setSelectedSubcategories([...selectedSubcategories, subcategory]);
    } else {
      setSelectedSubcategories(selectedSubcategories.filter((s) => s !== subcategory));
    }
  };

  return (
    <div className="space-y-8 min-w-0 overflow-hidden">
      {sortBy !== undefined && setSortBy && (
        <div>
          <h3 className="text-base font-semibold mb-3">Sort By</h3>
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="w-full h-10 bg-card border-primary/40 focus:border-primary">
              <SelectValue placeholder="Sort By" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="new">New Arrivals</SelectItem>
              <SelectItem value="price-low">Price: Low to High</SelectItem>
              <SelectItem value="price-high">Price: High to Low</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}
      <div>
        <h3 className="text-base font-semibold mb-4">Price Range</h3>
        <Slider
          value={priceRange}
          onValueChange={(v) => setPriceRange([v[0] ?? 0, v[1] ?? maxPrice])}
          min={0}
          max={maxPrice}
          step={Math.max(100, Math.floor(maxPrice / 100))}
          className="mb-4"
        />
        <div className="flex justify-between text-base text-muted-foreground">
          <span>₹{priceRange[0].toLocaleString()}</span>
          <span>₹{priceRange[1].toLocaleString()}</span>
        </div>
      </div>
      <div>
        <h3 className="text-base font-semibold mb-4">Category</h3>
        <Accordion type="multiple" className="w-full min-w-0">
          {categoriesData.map((category) => {
            const subcategories = subsByCat[category] || [];
            const hasSubcategories = subcategories.length > 0;
            
            return (
              <AccordionItem key={category} value={category} className="border-none min-w-0 overflow-hidden">
                <div className="flex items-center gap-2 py-1 min-w-0">
                  <Checkbox
                    id={`cat-${category}`}
                    checked={selectedCategories.includes(category)}
                    onCheckedChange={(checked) => handleCategoryToggle(category, checked === true)}
                    className="shrink-0"
                  />
                  <label
                    htmlFor={`cat-${category}`}
                    className="text-base font-medium leading-snug flex-1 min-w-0 break-words cursor-pointer"
                    onClick={(e) => {
                      e.preventDefault();
                      handleCategoryToggle(category, !selectedCategories.includes(category));
                    }}
                  >
                    {category}
                  </label>
                  {hasSubcategories && (
                    <AccordionTrigger className="py-0 h-auto shrink-0 [&[data-state=open]>svg]:rotate-180" />
                  )}
                </div>
                {hasSubcategories && (
                  <AccordionContent className="pb-2 pt-0">
                    <div className="ml-6 space-y-2 mt-2 min-w-0 overflow-hidden">
                      {subcategories.map((subcategory) => (
                        <div key={subcategory} className="flex items-center gap-2 min-w-0">
                          <Checkbox
                            id={`sub-${category}-${subcategory}`}
                            checked={selectedSubcategories.includes(subcategory)}
                            onCheckedChange={(checked) => handleSubcategoryToggle(subcategory, checked === true)}
                            className="shrink-0"
                          />
                          <label
                            htmlFor={`sub-${category}-${subcategory}`}
                            className="text-base text-muted-foreground leading-snug flex-1 min-w-0 break-words cursor-pointer"
                            onClick={(e) => {
                              e.preventDefault();
                              handleSubcategoryToggle(subcategory, !selectedSubcategories.includes(subcategory));
                            }}
                          >
                            {subcategory}
                          </label>
                        </div>
                      ))}
                    </div>
                  </AccordionContent>
                )}
              </AccordionItem>
            );
          })}
        </Accordion>
      </div>
    </div>
  );
}

const Products = () => {
  const { data } = useQuery<Product[]>({
    queryKey: ["products"],
    queryFn: getProducts,
    refetchInterval: 10000,
    refetchOnWindowFocus: true,
  });
  const maxPrice = useMemo(() => {
    const list = Array.isArray(data) ? data : [];
    const prices = list.map((p) => Number(p?.price) ?? 0).filter((n) => n > 0);
    return prices.length ? Math.max(...prices) : 10000;
  }, [data]);
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 10000]);
  useEffect(() => {
    setPriceRange([0, maxPrice]);
  }, [maxPrice]);
  const setPriceRangeClamped = (v: [number, number]) => {
    const [min, max] = v;
    setPriceRange([
      Math.max(0, Math.min(min, maxPrice)),
      Math.max(0, Math.min(max, maxPrice))
    ]);
    // Reset to page 1 when user explicitly changes price range
    const params = new URLSearchParams(location.search);
    params.delete("page");
    navigate({ search: params.toString() ? `?${params.toString()}` : "" }, { replace: true });
  };

  const [sortBy, setSortBy] = useState<string>("new");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedSubcategories, setSelectedSubcategories] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState<boolean>(false);

  const prevFilterKey = useRef<string | null>(null);
  const { data: categoriesData = [] } = useQuery<string[]>({
    queryKey: ["categories"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/api/categories`);
      if (!res.ok) return [];
      const d = await res.json();
      return Array.isArray(d) ? d : [];
    },
    refetchInterval: 10000,
    refetchOnWindowFocus: true,
  });
  
  const { data: subsByCat = {} as Record<string, string[]> } = useQuery<Record<string, string[]>>({
    queryKey: ["subcategories-all", categoriesData],
    queryFn: async () => {
      const cats = categoriesData || [];
      if (!cats.length) return {} as Record<string, string[]>;
      const entries = await Promise.all(cats.map(async (c) => {
        const res = await fetch(`${apiBase}/api/subcategories?category=${encodeURIComponent(c)}`);
        const arr = res.ok ? await res.json() : [];
        return [c, Array.isArray(arr) ? arr : []] as const;
      }));
      return Object.fromEntries(entries);
    },
    enabled: (categoriesData || []).length > 0,
    refetchInterval: 10000,
    refetchOnWindowFocus: true,
  });
  
  const location = useLocation();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const PER_PAGE = isMobile ? 34 : 35;
  const query = useMemo(() => new URLSearchParams(location.search).get("query")?.toLowerCase() ?? "", [location.search]);
  const queryRaw = useMemo(() => new URLSearchParams(location.search).get("query") ?? "", [location.search]);
  const categoryParam = useMemo(() => new URLSearchParams(location.search).get("category"), [location.search]);

  useEffect(() => {
    setSearchTerm(queryRaw);
  }, [queryRaw]);
  const subParam = useMemo(() => new URLSearchParams(location.search).get("sub"), [location.search]);
  const pageParam = useMemo(() => new URLSearchParams(location.search).get("page"), [location.search]);

  // Reset to page 1 when user changes filters. Exclude priceRange from key - it gets
  // initialized when maxPrice loads, which would wrongly reset pagination (e.g. when returning from product page).
  useEffect(() => {
    const key = `${query}|${sortBy}|${selectedCategories.join(",")}|${selectedSubcategories.join(",")}`;
    if (prevFilterKey.current !== null && prevFilterKey.current !== key) {
      const params = new URLSearchParams(location.search);
      params.delete("page");
      navigate({ search: params.toString() ? `?${params.toString()}` : "" }, { replace: true });
    }
    prevFilterKey.current = key;
  }, [query, sortBy, selectedCategories, selectedSubcategories, location.search, navigate]);

  // Check if we're on sale/bestsellers page (these should be preserved)
  const isSalePage = categoryParam?.toLowerCase() === "sale";
  const isBestsellersPage = categoryParam?.toLowerCase() === "bestsellers";
  const isSpecialPage = isSalePage || isBestsellersPage;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [categoryParam, subParam]);

  // When page type changes (sale <-> bestsellers), preserve filters in URL if they exist
  useEffect(() => {
    const currentPageType = categoryParam?.toLowerCase();
    const isSale = currentPageType === "sale";
    const isBestsellers = currentPageType === "bestsellers";
    
    if ((isSale || isBestsellers) && (selectedCategories.length > 0 || selectedSubcategories.length > 0)) {
      const params = new URLSearchParams(location.search);
      // Ensure page type is set
      if (isSale) {
        params.set("category", "sale");
      } else if (isBestsellers) {
        params.set("category", "bestsellers");
      }
      // Ensure filterCategory is set if filters exist
      const firstCat = selectedCategories[0];
      const firstSub = selectedSubcategories[0];
      if (firstCat && !params.get("filterCategory")) {
        params.set("filterCategory", firstCat);
      } else if (firstSub && !params.get("filterCategory")) {
        params.set("filterCategory", firstSub);
      }
      const newSearch = params.toString();
      const currentSearch = location.search.replace(/^\?/, "");
      if (newSearch !== currentSearch) {
        navigate({ search: newSearch ? `?${newSearch}` : "" }, { replace: true });
      }
    }
  }, [categoryParam, selectedCategories, selectedSubcategories, location.search, navigate]);

  // Initialize filters from URL (supports multiple filterCategory params)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const filterCategoryParams = params.getAll("filterCategory");
    
    if (filterCategoryParams.length > 0 && categoriesData.length > 0) {
      const cats: string[] = [];
      const subs: string[] = [];
      for (const val of filterCategoryParams) {
        const v = val.trim();
        if (!v) continue;
        const catMatch = categoriesData.find((c) => c.toLowerCase().trim() === v.toLowerCase().trim());
        if (catMatch && !cats.includes(catMatch)) {
          cats.push(catMatch);
        } else {
          for (const [, arr] of Object.entries(subsByCat)) {
            if (!Array.isArray(arr)) continue;
            const subName = arr.find((s) => (s || "").toLowerCase().trim() === v.toLowerCase().trim());
            if (subName && !subs.includes(subName)) {
              subs.push(subName);
              break;
            }
          }
        }
      }
      if (cats.length > 0 || subs.length > 0) {
        setSelectedCategories(cats);
        setSelectedSubcategories(subs);
        return;
      }
    }
    
    // Otherwise, initialize from category param (for regular shop pages, not sale/bestsellers)
    if (!categoryParam || !categoriesData.length || selectedCategories.length > 0) return;
    const lower = categoryParam.toLowerCase();
    if (lower === "sale" || lower === "bestsellers") return;
    const match = categoriesData.find((c) => c.toLowerCase().trim() === lower.trim());
    if (match) setSelectedCategories([match]);
  }, [categoryParam, categoriesData, subsByCat, location.search]);

  // Update URL when filters change or page type changes - preserve sale/bestsellers page type
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const currentPageType = categoryParam?.toLowerCase();
    const isSale = currentPageType === "sale";
    const isBestsellers = currentPageType === "bestsellers";
    const isSpecial = isSale || isBestsellers;
    
    // Preserve sale/bestsellers page type
    if (isSale) {
      params.set("category", "sale");
    } else if (isBestsellers) {
      params.set("category", "bestsellers");
    }
    
    // Update filterCategory params for filter selections (support multiple)
    params.delete("filterCategory");
    if (selectedCategories.length > 0 || selectedSubcategories.length > 0) {
      selectedCategories.forEach((c) => params.append("filterCategory", c));
      selectedSubcategories.forEach((s) => params.append("filterCategory", s));
    } else {
      if (!isSpecial) {
        params.delete("category");
      }
    }
    
    const newSearch = params.toString();
    const currentSearch = location.search.replace(/^\?/, "");
    if (newSearch !== currentSearch) {
      navigate({ search: newSearch ? `?${newSearch}` : "" }, { replace: true });
    }
  }, [selectedCategories, selectedSubcategories, categoryParam, location.search, navigate]);

  const products = useMemo(() => {
    const list = Array.isArray(data) ? data : [];
    const name = (p: Product) => (p?.name ?? "").toString();
    const brand = (p: Product) => (p?.brand ?? "").toString();
    const category = (p: Product) => (p?.category ?? "").toString();
    const parentCategory = (p: Product) => (p as Product & { parentCategory?: string })?.parentCategory ?? "";
    const effectiveParent = (p: Product): string => {
      const pc = parentCategory(p);
      if (pc) return pc;
      const cat = category(p);
      for (const [par, subs] of Object.entries(subsByCat)) {
        if (Array.isArray(subs) && subs.some((s) => (s || "").toLowerCase() === cat.toLowerCase())) return par;
      }
      return cat;
    };
    const price = (p: Product) => Number(p?.price) ?? 0;
    
    // Get all filterCategory values from URL (for filter selections)
    const filterCategoryParams = new URLSearchParams(location.search).getAll("filterCategory");
    
    // Determine page type directly from categoryParam (more reliable than computed values)
    const pageType = categoryParam?.toLowerCase();
    const isSale = pageType === "sale";
    const isBestsellers = pageType === "bestsellers";
    const isSpecial = isSale || isBestsellers;
    
    const filtered = list.filter((p) => {
      if (!p || (p.id == null && !p.name)) return false;
      
      // 1. First check query match
      const matchesQuery = query
        ? (name(p).toLowerCase().includes(query) || brand(p).toLowerCase().includes(query) || category(p).toLowerCase().includes(query))
        : true;
      if (!matchesQuery) return false;
      
      // 2. Then check page type (sale/bestsellers) - this should ALWAYS be checked first
      const matchesPageType = (() => {
        if (isSale) return p.isSale === true;
        if (isBestsellers) return p.isBestseller === true;
        // For regular shop page, check if categoryParam matches product (parent or subcategory)
        if (categoryParam && !isSpecial) {
          if (subParam) {
            const subLc = subParam.toLowerCase();
            const catLc = category(p).toLowerCase();
            const effParent = effectiveParent(p);
            return catLc === subLc && effParent.toLowerCase().includes(categoryParam.toLowerCase());
          }
          return effectiveParent(p).toLowerCase().includes(categoryParam.toLowerCase());
        }
        return true;
      })();
      if (!matchesPageType) return false;
      
      // 3. Then apply category/subcategory filters (from URL params and selected filters)
      const matchesCategorySelection = (() => {
        const filtersToCheck: string[] = [];
        filterCategoryParams.forEach((v) => {
          if (v && !filtersToCheck.includes(v)) filtersToCheck.push(v);
        });
        selectedCategories.forEach(c => {
          if (!filtersToCheck.includes(c)) filtersToCheck.push(c);
        });
        selectedSubcategories.forEach(s => {
          if (!filtersToCheck.includes(s)) filtersToCheck.push(s);
        });
        if (filtersToCheck.length === 0) return true;
        
        // Product matches if its category or parent category matches ANY of the selected filters
        if (filtersToCheck.length > 0) {
          return filtersToCheck.some((filter) => {
            const filterLower = filter.toLowerCase();
            const productCatLower = category(p).toLowerCase();
            const effParentLower = effectiveParent(p).toLowerCase();
            return productCatLower.includes(filterLower) || productCatLower === filterLower
              || effParentLower.includes(filterLower) || effParentLower === filterLower;
          });
        }
        
        return true;
      })();
      if (!matchesCategorySelection) return false;
      
      // 4. Finally check price range
      const prodPrice = price(p);
      const matchesPrice = prodPrice >= priceRange[0] && prodPrice <= priceRange[1];
      return matchesPrice;
    });
    if (sortBy === "price-low") return [...filtered].sort((a, b) => price(a) - price(b));
    if (sortBy === "price-high") return [...filtered].sort((a, b) => price(b) - price(a));
    if (sortBy === "new") {
      const withCreated = filtered as (Product & { createdAt?: number })[];
      return [...withCreated].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
    }
    return filtered;
  }, [data, query, categoryParam, subParam, selectedCategories, selectedSubcategories, priceRange, sortBy, location.search, subsByCat]);

  const totalProducts = products.length;
  const totalPages = Math.max(1, Math.ceil(totalProducts / PER_PAGE));
  const currentPage = Math.min(Math.max(1, parseInt(pageParam || "1", 10) || 1), totalPages);
  const paginatedProducts = products.slice((currentPage - 1) * PER_PAGE, currentPage * PER_PAGE);

  const setPage = (p: number) => {
    const params = new URLSearchParams(location.search);
    if (p <= 1) params.delete("page");
    else params.set("page", String(p));
    navigate({ search: params.toString() ? `?${params.toString()}` : "" });
  };

  useEffect(() => {
    if (currentPage > totalPages && totalPages >= 1) {
      const params = new URLSearchParams(location.search);
      params.delete("page");
      navigate({ search: params.toString() ? `?${params.toString()}` : "" });
    }
  }, [currentPage, totalPages, location.search, navigate]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [currentPage]);

  return (
    <div className="container px-4 py-8">
      {/* Mobile: Header + Search + Filters */}
      <div className="lg:hidden mb-5">
        <h1 className="font-serif text-2xl font-bold mb-3.5">Shop Sarees</h1>
        <div className="flex items-center gap-2 w-full">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground z-10 pointer-events-none" />
            <SearchInput
              type="text"
              value={searchTerm}
              onChange={(e) => {
                const v = e.target.value;
                setSearchTerm(v);
                if (!v.trim() && query) {
                  const params = new URLSearchParams(location.search);
                  params.delete("query");
                  navigate({ search: params.toString() ? `?${params.toString()}` : "" });
                }
              }}
              onClear={() => {
                setSearchTerm("");
                const params = new URLSearchParams(location.search);
                params.delete("query");
                navigate({ search: params.toString() ? `?${params.toString()}` : "" });
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  const params = new URLSearchParams(location.search);
                  if (searchTerm.trim()) params.set("query", searchTerm.trim());
                  else params.delete("query");
                  navigate({ search: params.toString() ? `?${params.toString()}` : "" });
                }
              }}
              placeholder="Search..."
              className="pl-9 h-10 bg-card border-primary/40 focus-visible:border-primary"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            className={`h-10 w-10 shrink-0 transition-colors ${
              mobileFiltersOpen
                ? "bg-primary text-primary-foreground border-primary hover:bg-primary/90 hover:text-primary-foreground"
                : "bg-card border-primary/40 hover:border-primary hover:bg-primary/10 hover:text-primary"
            }`}
            aria-label="Filters"
            aria-expanded={mobileFiltersOpen}
          >
            <ListFilter className="h-4 w-4" />
          </Button>
        </div>

        {mobileFiltersOpen && (
          <div className="mt-3 rounded-2xl border border-primary/25 bg-card p-3.5 shadow-lg space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-base font-bold">Filter &amp; Sort</h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/50"
                aria-label="Close filters"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Sort By */}
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Sort By</p>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { value: "new", label: "New Arrivals" },
                  { value: "price-low", label: "Low → High" },
                  { value: "price-high", label: "High → Low" },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setSortBy(opt.value)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-medium border transition-colors ${
                      sortBy === opt.value
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background text-foreground border-border hover:border-primary/40"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Price Range */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-muted-foreground uppercase tracking-wider">Price</span>
                <span className="font-medium text-foreground">
                  ₹{priceRange[0].toLocaleString()} – ₹{priceRange[1].toLocaleString()}
                </span>
              </div>
              <Slider
                value={priceRange}
                onValueChange={(v) => setPriceRangeClamped([v[0] ?? 0, v[1] ?? maxPrice])}
                min={0}
                max={maxPrice}
                step={Math.max(100, Math.floor(maxPrice / 100))}
              />
            </div>

            {/* Categories */}
            {categoriesData.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Category</p>
                <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pr-1">
                  {categoriesData.map((category) => {
                    const active = selectedCategories.includes(category);
                    return (
                      <button
                        key={category}
                        type="button"
                        onClick={() => {
                          if (active) {
                            setSelectedCategories(selectedCategories.filter((c) => c !== category));
                            const subsToRemove = subsByCat[category] || [];
                            setSelectedSubcategories(selectedSubcategories.filter((s) => !subsToRemove.includes(s)));
                          } else {
                            setSelectedCategories([...selectedCategories, category]);
                          }
                        }}
                        className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                          active
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-background text-foreground border-border hover:border-primary/40"
                        }`}
                      >
                        {category}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="flex-1 rounded-xl h-9"
                onClick={() => {
                  setSortBy("new");
                  setPriceRangeClamped([0, maxPrice]);
                  setSelectedCategories([]);
                  setSelectedSubcategories([]);
                }}
              >
                Clear
              </Button>
              <Button
                type="button"
                size="sm"
                className="flex-1 rounded-xl h-9"
                onClick={() => setMobileFiltersOpen(false)}
              >
                Apply
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Full-width products layout with Filter drawer & Sort By on desktop */}
      <div className="grid grid-cols-1 gap-y-4">
        <div className="min-w-0 space-y-6">
          <div className="hidden lg:flex items-center justify-between gap-4">
            <h1 className="font-serif text-3xl md:text-4xl font-bold">Shop Sarees</h1>
            <div className="flex items-center gap-3">
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="outline" className="gap-2">
                    <ListFilter className="h-4 w-4" />
                    Filter
                    {selectedCategories.length + selectedSubcategories.length > 0 && (
                      <span className="ml-0.5 rounded-full bg-primary text-primary-foreground px-1.5 py-0.5 text-[10px] font-bold leading-none">
                        {selectedCategories.length + selectedSubcategories.length}
                      </span>
                    )}
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" className="w-[340px] sm:w-[380px] overflow-y-auto">
                  <SheetHeader>
                    <SheetTitle className="font-serif text-xl">Filters</SheetTitle>
                  </SheetHeader>
                  <div className="mt-5">
                    <FiltersPanel
                      priceRange={priceRange}
                      setPriceRange={setPriceRangeClamped}
                      maxPrice={maxPrice}
                      selectedCategories={selectedCategories}
                      setSelectedCategories={setSelectedCategories}
                      selectedSubcategories={selectedSubcategories}
                      setSelectedSubcategories={setSelectedSubcategories}
                      categoriesData={categoriesData}
                      subsByCat={subsByCat}
                    />
                  </div>
                </SheetContent>
              </Sheet>
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Sort By" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="new">New Arrivals</SelectItem>
                  <SelectItem value="price-low">Price: Low to High</SelectItem>
                  <SelectItem value="price-high">Price: High to Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

      {totalProducts === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
          <div className="relative mb-6">
            <PackageSearch className="h-24 w-24 text-muted-foreground/40 mx-auto" />
            <SearchX className="h-12 w-12 text-muted-foreground absolute -bottom-2 -right-2" />
          </div>
          <h2 className="text-2xl md:text-3xl font-serif font-bold mb-3 text-foreground">
            Oops! No Products Found
          </h2>
          <p className="text-muted-foreground text-base md:text-lg max-w-md mb-6">
            {query ? (
              <>
                We couldn't find any products matching <span className="font-semibold text-foreground">"{query}"</span>. 
                Try adjusting your search or filters to discover our beautiful collection.
              </>
            ) : (
              <>
                No products match your current filters. Try adjusting the price range or selecting different categories.
              </>
            )}
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            {query && (
              <Button
                variant="outline"
                onClick={() => {
                  setSearchTerm("");
                  navigate({ search: "" });
                }}
              >
                Clear Search
              </Button>
            )}
            {(selectedCategories.length > 0 || selectedSubcategories.length > 0) && (
              <Button
                variant="outline"
                onClick={() => {
                  setSelectedCategories([]);
                  setSelectedSubcategories([]);
                }}
              >
                Clear Filters
              </Button>
            )}
            <Button
              onClick={() => {
                setSearchTerm("");
                navigate("/products");
                setSelectedCategories([]);
                setSelectedSubcategories([]);
                setPriceRange([0, maxPrice]);
              }}
            >
              View All Products
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
            {paginatedProducts.map((product) => (
              <ProductCard key={product.id} product={product} compact returnTo={`/products${location.search ? location.search : ""}`} />
            ))}
          </div>
          {totalPages > 1 && (
            <nav
              className="mt-8 flex items-center justify-center gap-1 sm:gap-1.5"
              aria-label="Pagination"
            >
              <button
                type="button"
                aria-label="Previous page"
                disabled={currentPage <= 1}
                onClick={() => setPage(currentPage - 1)}
                className="inline-flex items-center justify-center gap-1 h-8 px-2 sm:px-3 rounded-md text-xs sm:text-sm font-medium text-muted-foreground hover:bg-primary/10 hover:text-primary disabled:opacity-40 disabled:pointer-events-none transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Previous</span>
              </button>
              <div className="flex items-center gap-0.5 sm:gap-1">
                {(() => {
                  const pages: (number | "ellipsis")[] = [];
                  if (totalPages <= 7) {
                    for (let i = 1; i <= totalPages; i++) pages.push(i);
                  } else {
                    pages.push(1);
                    if (currentPage > 3) pages.push("ellipsis");
                    const start = Math.max(2, currentPage - 1);
                    const end = Math.min(totalPages - 1, currentPage + 1);
                    for (let i = start; i <= end; i++) pages.push(i);
                    if (currentPage < totalPages - 2) pages.push("ellipsis");
                    pages.push(totalPages);
                  }
                  return pages.map((p, i) =>
                    p === "ellipsis" ? (
                      <span
                        key={`e-${i}`}
                        className="px-1 sm:px-2 py-1 text-xs sm:text-sm text-muted-foreground select-none"
                      >
                        ...
                      </span>
                    ) : (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPage(p)}
                        className={`min-w-[28px] sm:min-w-[32px] h-8 px-1.5 sm:px-2 rounded-md text-xs sm:text-sm font-medium transition-colors ${
                          p === currentPage
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "text-muted-foreground hover:bg-primary/10 hover:text-primary"
                        }`}
                      >
                        {p}
                      </button>
                    )
                  );
                })()}
              </div>
              <button
                type="button"
                aria-label="Next page"
                disabled={currentPage >= totalPages}
                onClick={() => setPage(currentPage + 1)}
                className="inline-flex items-center justify-center gap-1 h-8 px-2 sm:px-3 rounded-md text-xs sm:text-sm font-medium text-muted-foreground hover:bg-primary/10 hover:text-primary disabled:opacity-40 disabled:pointer-events-none transition-colors"
              >
                <span className="hidden sm:inline">Next</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </nav>
          )}
        </>
      )}
        </div>
      </div>
    </div>
  );
};

export default Products;
