"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSceneStore } from "@/store/useSceneStore";

interface FormValues {
  name: string;
  email: string;
  inquiryType: "Private Viewing" | "Floorplans & Pricing" | "Partnership";
  message: string;
}

type FormErrors = Partial<Record<keyof FormValues, string>>;

const INITIAL_VALUES: FormValues = {
  name: "",
  email: "",
  inquiryType: "Private Viewing",
  message: "",
};

function validate(values: FormValues): FormErrors {
  const errors: FormErrors = {};
  if (values.name.trim().length < 2) {
    errors.name = "Enter your full name (at least 2 characters).";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
    errors.email = "Enter a valid email address.";
  }
  if (values.message.trim().length < 10) {
    errors.message = "Share a short note (at least 10 characters).";
  }
  return errors;
}

export function ContactView() {
  const [values, setValues] = useState<FormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitted, setSubmitted] = useState(false);

  const setRouteMode = useSceneStore((s) => s.setRouteMode);
  const setContactPlanCompleted = useSceneStore((s) => s.setContactPlanCompleted);

  useEffect(() => {
    setRouteMode("contact");
    setContactPlanCompleted(false);

    return () => {
      setContactPlanCompleted(false);
    };
  }, [setRouteMode, setContactPlanCompleted]);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const nextErrors = validate(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitted(true);
    // Triggers the glowing apricot 2D floorplan on the dark plinth to finish drawing itself
    setContactPlanCompleted(true);
  };

  const handleReset = () => {
    setValues(INITIAL_VALUES);
    setErrors({});
    setSubmitted(false);
    setContactPlanCompleted(false);
  };

  return (
    <main className="relative w-full">
      {/* SECTION 1 — Dark Dusk Contact Stage over glowing apricot floorplan */}
      <section className="safe-px relative flex min-h-dvh items-center overflow-hidden pt-28 pb-16 text-[#EBDDD0]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 -z-10 hidden w-[58%] bg-gradient-to-r from-[#1C121B]/94 via-[#1C121B]/72 to-transparent md:block"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[#1C121B]/72 md:hidden"
        />

        <div className="mx-auto w-full max-w-[1440px]">
          <div className="w-full max-w-[520px]">
            <div className="flex items-center gap-3.5">
              <span aria-hidden="true" className="h-px w-8 bg-[#F0A875]" />
              <p className="text-[14px] font-normal tracking-[0.14em] text-[#EBDDD0]/86 uppercase">
                Contact · Cairo Studio
              </p>
            </div>
            <h1 className="font-display mt-4 text-[clamp(2.45rem,4.3vw,3.9rem)] leading-[1.03] font-extralight text-[#EBDDD0]">
              Begin a conversation.
            </h1>

            <p className="mt-4 border-l border-[#F0A875] pl-3.5 text-[14px] font-normal text-[#EBDDD0]/82">
              Demo form — client-side validation only; no message is actually sent.
            </p>

            {submitted ? (
              <div className="mt-8 border-t border-[#EBDDD0]/22 pt-6">
                <div className="text-[14px] font-normal tracking-[0.14em] text-[#F0A875] uppercase">
                  Inquiry recorded (demo)
                </div>
                <p className="mt-3 text-[16px] leading-[1.6] text-[#EBDDD0]/88 md:text-[18px]">
                  Thank you, {values.name.trim()}. Watch the glowing floorplan beside you
                  complete its architectural linework.
                </p>
                <div className="mt-7 flex flex-wrap items-center gap-3.5">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="min-h-[46px] cursor-pointer bg-[#EBDDD0] px-7 text-[14px] font-medium tracking-[0.14em] text-[#1C121B] uppercase transition-colors hover:bg-[#F0A875]"
                  >
                    Reset drawing
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-4">
                <div>
                  <label
                    htmlFor="contact-name"
                    className="mb-1.5 block text-[14px] font-normal tracking-[0.08em] text-[#EBDDD0]/85 uppercase"
                  >
                    Full name
                  </label>
                  <input
                    id="contact-name"
                    name="name"
                    type="text"
                    value={values.name}
                    onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))}
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby={errors.name ? "contact-name-error" : undefined}
                    placeholder="Karim Hassan"
                    className="min-h-[46px] w-full border border-[#EBDDD0]/30 bg-[#1C121B]/55 px-3.5 text-[16px] text-[#EBDDD0] placeholder:text-[#EBDDD0]/40 focus:border-[#F0A875] focus:outline-none"
                  />
                  {errors.name && (
                    <p id="contact-name-error" className="mt-1 text-[14px] font-normal text-[#F0A875]">
                      {errors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="contact-email"
                    className="mb-1.5 block text-[14px] font-normal tracking-[0.08em] text-[#EBDDD0]/85 uppercase"
                  >
                    Email address
                  </label>
                  <input
                    id="contact-email"
                    name="email"
                    type="email"
                    value={values.email}
                    onChange={(e) => setValues((v) => ({ ...v, email: e.target.value }))}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? "contact-email-error" : undefined}
                    placeholder="karim@example.com"
                    className="min-h-[46px] w-full border border-[#EBDDD0]/30 bg-[#1C121B]/55 px-3.5 text-[16px] text-[#EBDDD0] placeholder:text-[#EBDDD0]/40 focus:border-[#F0A875] focus:outline-none"
                  />
                  {errors.email && (
                    <p id="contact-email-error" className="mt-1 text-[14px] font-normal text-[#F0A875]">
                      {errors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="contact-type"
                    className="mb-1.5 block text-[14px] font-normal tracking-[0.08em] text-[#EBDDD0]/85 uppercase"
                  >
                    Inquiry type
                  </label>
                  <select
                    id="contact-type"
                    name="inquiryType"
                    value={values.inquiryType}
                    onChange={(e) =>
                      setValues((v) => ({
                        ...v,
                        inquiryType: e.target.value as FormValues["inquiryType"],
                      }))
                    }
                    className="min-h-[46px] w-full border border-[#EBDDD0]/30 bg-[#1C121B] px-3.5 text-[16px] text-[#EBDDD0] focus:border-[#F0A875] focus:outline-none"
                  >
                    <option value="Private Viewing">Private Viewing</option>
                    <option value="Floorplans & Pricing">Floorplans &amp; Pricing</option>
                    <option value="Partnership">Partnership</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="contact-message"
                    className="mb-1.5 block text-[14px] font-normal tracking-[0.08em] text-[#EBDDD0]/85 uppercase"
                  >
                    Message
                  </label>
                  <textarea
                    id="contact-message"
                    name="message"
                    rows={3}
                    value={values.message}
                    onChange={(e) => setValues((v) => ({ ...v, message: e.target.value }))}
                    aria-invalid={Boolean(errors.message)}
                    aria-describedby={errors.message ? "contact-message-error" : undefined}
                    placeholder="Tell us which residence type or level interests you."
                    className="w-full border border-[#EBDDD0]/30 bg-[#1C121B]/55 px-3.5 py-2.5 text-[16px] text-[#EBDDD0] placeholder:text-[#EBDDD0]/40 focus:border-[#F0A875] focus:outline-none"
                  />
                  {errors.message && (
                    <p id="contact-message-error" className="mt-1 text-[14px] font-normal text-[#F0A875]">
                      {errors.message}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  className="min-h-[48px] w-full cursor-pointer bg-[#EBDDD0] px-7 text-[14px] font-medium tracking-[0.14em] text-[#1C121B] uppercase transition-colors hover:bg-[#F0A875] hover:text-[#1C121B]"
                >
                  Send inquiry
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 2 — Alternating Cream Studio Info Band (#EBDDD0) */}
      <section className="safe-px relative bg-[#EBDDD0] py-16 text-[#1C121B] md:py-20">
        <div className="mx-auto grid max-w-[1440px] gap-8 md:grid-cols-3 md:items-end">
          <div>
            <div className="text-[14px] tracking-[0.14em] text-[#5A4252] uppercase">Studio</div>
            <div className="mt-2 text-[18px] font-normal text-[#1C121B]">
              New Cairo, East Axis — By private appointment
            </div>
          </div>
          <div>
            <div className="text-[14px] tracking-[0.14em] text-[#5A4252] uppercase">Direct</div>
            <div className="mt-2 text-[18px] font-normal text-[#1C121B]">
              studio@sora-developments.example
            </div>
          </div>
          <div className="md:text-right">
            <Link
              href="/projects"
              className="inline-flex min-h-[46px] items-center justify-center border border-[#1C121B] px-6 text-[14px] font-normal tracking-[0.14em] text-[#1C121B] uppercase transition-colors hover:bg-[#1C121B] hover:text-[#EBDDD0]"
            >
              View portfolio
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
