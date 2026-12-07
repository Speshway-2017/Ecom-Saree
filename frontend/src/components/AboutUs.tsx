import { Link } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import hero1 from "@/assets/hero-saree-1.jpg";

const stats = [
  { value: "100% PURE", label: "Authentic Silk & Handloom" },
  { value: "500+", label: "Master Weavers" },
  { value: "4.9 / 5", label: "Customer Rating" },
  { value: "5–6 DAYS", label: "Pan-India Delivery" },
];

const pillars = [
  {
    title: "Direct From Looms",
    description:
      "We partner directly with master weavers in Varanasi, Kanchipuram, and artisan clusters across India to preserve genuine heritage.",
  },
  {
    title: "Uncompromising Craft",
    description:
      "Every saree is inspected thread by thread for pure zari, rich weave density, and enduring drape that lasts generations.",
  },
  {
    title: "Curated For Every Moment",
    description:
      "From bridal Kanjeevarams and festive Banarasi silks to effortless handloom cottons, each piece is chosen with care.",
  },
];

const commitments = [
  "Authentic silk & handloom weaves at fair prices",
  "Direct support for traditional artisan families",
  "Dedicated styling & customer care for every order",
  "Complimentary doorstep shipping across India",
];

const AboutUs = () => {
  return (
    <div className="py-10 md:py-16 space-y-14">
      {/* Editorial Header */}
      <section className="max-w-3xl mx-auto text-center space-y-5 px-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-secondary">
          Savitri Saree Mandir &bull; Heritage Craftsmanship
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl md:text-6xl font-normal tracking-wide uppercase leading-[1.12] text-foreground">
          WE CURATE THE{" "}
          <span className="text-secondary">TIMELESS SAREE</span>
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl mx-auto">
          Savitri Saree Mandir was born from a reverence for authentic Indian handlooms. We collaborate directly with master weavers across heritage clusters to bring you pure silk, intricate zari, and enduring elegance.
        </p>
      </section>

      <div className="border-t" />

      {/* 4-Column Stat Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {stats.map((stat) => (
          <div
            key={stat.value}
            className="rounded-xl border bg-card px-4 py-7 text-center shadow-sm space-y-1.5"
          >
            <div className="font-serif text-2xl sm:text-3xl font-semibold tracking-wide text-secondary">
              {stat.value}
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground font-medium">
              {stat.label}
            </p>
          </div>
        ))}
      </section>

      {/* Story & Craftsmanship Split */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
        <div className="md:col-span-5 relative rounded-2xl overflow-hidden border bg-card shadow-sm aspect-[4/5] max-h-[420px] w-full">
          <img
            src={hero1}
            alt="Savitri Sarees Pure Silk"
            className="h-full w-full object-cover object-[70%_15%]"
          />
        </div>

        <div className="md:col-span-7 space-y-6">
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-secondary">
              Our Philosophy
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-foreground">
              A Sacred Space for Indian Weaves
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Our name, &ldquo;Savitri Saree Mandir,&rdquo; reflects our promise to treat every saree with devotion and care—connecting skilled artisans with women who cherish grace, tradition, and quality.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            {pillars.map((pillar) => (
              <div
                key={pillar.title}
                className="rounded-xl border bg-card p-4 space-y-1.5"
              >
                <h3 className="font-serif text-base font-bold text-primary">
                  {pillar.title}
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {pillar.description}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
            {commitments.map((item) => (
              <div key={item} className="flex items-center gap-2 text-sm text-muted-foreground">
                <span className="h-5 w-5 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <Check className="h-3 w-3" />
                </span>
                <span>{item}</span>
              </div>
            ))}
          </div>

          <div className="pt-2 flex flex-wrap gap-3">
            <Link to="/products">
              <Button className="rounded-xl px-6 font-semibold gap-2">
                Explore Sarees
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/pages/contact-us">
              <Button variant="outline" className="rounded-xl px-6 font-semibold">
                Contact Us
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};

export default AboutUs;
