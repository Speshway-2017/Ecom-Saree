import { useNavigate } from "react-router-dom";
import { ArrowLeft, Mail, MapPin, Phone, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

const sections = [
  {
    num: "01",
    title: "Agreement to Terms",
    blocks: [
      {
        body: "By accessing or using the Savitri Saree Mandir website, mobile app, and services, you agree to be bound by these Terms and Conditions. If you disagree with any part of these terms, you may not access our service.",
      },
    ],
  },
  {
    num: "02",
    title: "Use of Website",
    blocks: [
      {
        heading: "Eligibility",
        body: "You must be at least 18 years old to use this website and make purchases. By using this service, you represent and warrant that you are of legal age to form a binding contract.",
      },
      {
        heading: "Account Registration",
        body: "You may be required to create an account to access certain features. You are responsible for maintaining the confidentiality of your account credentials and for all activities that occur under your account.",
      },
    ],
  },
  {
    num: "03",
    title: "Products & Pricing",
    blocks: [
      {
        heading: "Product Information",
        body: "We strive to provide accurate product descriptions, images, and pricing. Slight variations in weave or shade under lighting are natural characteristics of authentic handloom craftsmanship.",
      },
      {
        heading: "Pricing",
        body: "All prices are in Indian Rupees (₹) unless otherwise stated. We reserve the right to change prices at any time without prior notice. Applicable shipping charges are shown at checkout.",
      },
      {
        heading: "Product Availability",
        body: "Product availability is subject to change. If a product becomes unavailable after you place an order, we will notify you and provide a full refund.",
      },
    ],
  },
  {
    num: "04",
    title: "Orders & Payment",
    blocks: [
      {
        heading: "Order Acceptance",
        body: "Your order is an offer to purchase products from us. We reserve the right to accept or reject any order due to stock availability, pricing errors, or suspected fraudulent activity.",
      },
      {
        heading: "Payment Terms",
        body: "We accept credit/debit cards, UPI, net banking, and Cash on Delivery (where available). All online payments are processed securely through our payment partners.",
      },
      {
        heading: "Order Cancellation",
        body: "You may cancel your order before it is shipped. Once shipped, orders may be returned in accordance with our Returns Policy.",
      },
    ],
  },
  {
    num: "05",
    title: "Shipping & Delivery",
    blocks: [
      {
        body: "We ship to addresses across India. Delivery timelines are estimates and may vary due to carrier or regional delays. Risk of loss passes to you upon delivery.",
      },
    ],
  },
  {
    num: "06",
    title: "Intellectual Property",
    blocks: [
      {
        body: "All content on this platform—including text, graphics, logos, product photography, and software—is the property of Savitri Saree Mandir and protected by copyright and trademark laws.",
      },
    ],
  },
  {
    num: "07",
    title: "User Conduct",
    list: [
      "Use the platform for any unlawful purpose",
      "Attempt to gain unauthorized access to any part of the service",
      "Transmit viruses, malware, or harmful code",
      "Interfere with or disrupt servers or networks",
      "Use automated systems to scrape or access the site without permission",
      "Impersonate any person or entity",
    ],
  },
  {
    num: "08",
    title: "Liability, Disputes & Updates",
    blocks: [
      {
        heading: "Limitation of Liability & Indemnification",
        body: "To the fullest extent permitted by law, Savitri Saree Mandir shall not be liable for indirect, incidental, or consequential damages arising from your use of the service. You agree to indemnify Savitri Saree Mandir against claims resulting from violation of these terms.",
      },
      {
        heading: "Dispute Resolution",
        body: "Any disputes arising out of these terms shall be resolved through good-faith negotiations and, if unresolved, shall be subject to the exclusive jurisdiction of the courts in India.",
      },
      {
        heading: "Modifications & Severability",
        body: "We may update these Terms & Conditions at any time. Continued use after updates constitutes acceptance. If any provision is held invalid, remaining provisions stay in full force.",
      },
    ],
  },
];

const TermsConditions = () => {
  const navigate = useNavigate();

  return (
    <div className="max-w-3xl mx-auto pt-3 pb-24 md:pb-10 space-y-4">
      <div className="flex items-center">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => navigate(-1)}
          className="-ml-2 text-muted-foreground hover:text-foreground hover:bg-primary/10"
        >
          <ArrowLeft className="h-4 w-4 mr-1.5" />
          Back
        </Button>
      </div>

      {/* Hero Header Card */}
      <div className="rounded-2xl border bg-gradient-to-br from-primary via-primary to-primary/90 text-primary-foreground p-5 sm:p-7 shadow-sm space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest">
          <ShieldCheck className="h-3.5 w-3.5" />
          Legal &amp; Policies
        </div>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight">
          Terms &amp; Conditions
        </h1>
        <p className="text-xs sm:text-sm text-primary-foreground/85 leading-relaxed">
          Please read these terms carefully before using Savitri Saree Mandir.
        </p>
        <p className="inline-block text-[11px] text-primary-foreground/80 bg-black/15 rounded-full px-2.5 py-0.5">
          Last updated: January 2025
        </p>
      </div>

      {/* Section Cards */}
      <div className="space-y-3">
        {sections.map((section) => (
          <section
            key={section.num}
            className="rounded-2xl border bg-card p-4 sm:p-5 shadow-sm space-y-3"
          >
            <div className="flex items-center gap-2.5">
              <span className="h-7 w-7 rounded-lg bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0">
                {section.num}
              </span>
              <h2 className="font-serif text-base sm:text-lg font-bold text-foreground">
                {section.title}
              </h2>
            </div>

            {section.blocks?.map((block, idx) => (
              <div key={idx} className="space-y-1">
                {block.heading && (
                  <h3 className="text-xs sm:text-sm font-semibold text-foreground">
                    {block.heading}
                  </h3>
                )}
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  {block.body}
                </p>
              </div>
            ))}

            {section.list && (
              <ul className="space-y-1.5 text-xs sm:text-sm text-muted-foreground list-disc list-inside">
                {section.list.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>

      {/* Contact Card */}
      <section className="rounded-2xl border bg-card p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex items-center gap-2.5">
          <span className="h-7 w-7 rounded-lg bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0">
            09
          </span>
          <h2 className="font-serif text-base sm:text-lg font-bold text-foreground">
            Contact Information
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Questions about these Terms &amp; Conditions? Reach out to our team:
        </p>
        <div className="rounded-xl bg-muted/40 border p-3.5 space-y-2 text-xs sm:text-sm">
          <p className="font-semibold text-foreground">Savitri Saree Mandir</p>
          <a
            href="mailto:legal@savitrisareemandir.com"
            className="flex items-center gap-2 text-primary hover:underline"
          >
            <Mail className="h-3.5 w-3.5 shrink-0" />
            legal@savitrisareemandir.com
          </a>
          <a
            href="tel:+919876543210"
            className="flex items-center gap-2 text-foreground/85 hover:text-primary"
          >
            <Phone className="h-3.5 w-3.5 text-primary shrink-0" />
            +91 98765 43210
          </a>
          <p className="flex items-center gap-2 text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
            Main Street, City Center, India
          </p>
        </div>
        <p className="text-[11px] text-muted-foreground italic pt-1">
          By using this website, you acknowledge that you have read, understood, and agree to be bound by these Terms &amp; Conditions.
        </p>
      </section>
    </div>
  );
};

export default TermsConditions;

