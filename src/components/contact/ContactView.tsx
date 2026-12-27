"use client";

import { useEffect, useState, type FormEvent } from "react";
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
    // Triggers the 2D floorplan on the 3D plinth to finish drawing itself
    setContactPlanCompleted(true);
  };

  const handleReset = () => {
    setValues(INITIAL_VALUES);
    setErrors({});
    setSubmitted(false);
    setContactPlanCompleted(false);
  };

  return (
    <main className="safe-px relative mx-auto flex min-h-dvh w-full max-w-[1440px] items-center pt-24 pb-14 md:pt-28">
      <div className="w-full max-w-lg border border-ink bg-paper/94 p-6 backdrop-blur-sm md:p-9">
        <p className="text-[14px] font-medium tracking-[0.14em] text-ink uppercase">
          Contact · Cairo Studio
        </p>
        <h1 className="font-display mt-2 text-[clamp(2.5rem,5.5vw,4.5rem)] leading-[0.95] text-ink">
          Begin a conversation.
        </h1>

        <p className="mt-3 border-l-2 border-ink bg-white px-3 py-2 text-[14px] font-medium text-ink">
          Demo form — client-side validation only; no message is actually sent.
        </p>

        {submitted ? (
          <div className="mt-6 border border-ink bg-white p-5">
            <div className="text-[14px] font-semibold tracking-[0.08em] text-ink uppercase">
              Inquiry recorded (demo)
            </div>
            <p className="mt-2 text-[15px] leading-relaxed text-ink">
              Thank you, {values.name.trim()}. Watch the architectural plan on the plinth
              complete its linework.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleReset}
                className="min-h-[44px] cursor-pointer border border-ink bg-ink px-5 text-[14px] font-medium text-white transition-colors hover:bg-white hover:text-ink"
              >
                Reset drawing
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="contact-name"
                className="mb-1.5 block text-[14px] font-medium text-ink"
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
                className="min-h-[44px] w-full border border-ink bg-white px-3 text-[15px] text-ink placeholder:text-ink/45"
              />
              {errors.name && (
                <p id="contact-name-error" className="mt-1 text-[14px] font-medium text-ink">
                  {errors.name}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="contact-email"
                className="mb-1.5 block text-[14px] font-medium text-ink"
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
                className="min-h-[44px] w-full border border-ink bg-white px-3 text-[15px] text-ink placeholder:text-ink/45"
              />
              {errors.email && (
                <p id="contact-email-error" className="mt-1 text-[14px] font-medium text-ink">
                  {errors.email}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="contact-type"
                className="mb-1.5 block text-[14px] font-medium text-ink"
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
                className="min-h-[44px] w-full border border-ink bg-white px-3 text-[15px] text-ink"
              >
                <option value="Private Viewing">Private Viewing</option>
                <option value="Floorplans & Pricing">Floorplans &amp; Pricing</option>
                <option value="Partnership">Partnership</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="contact-message"
                className="mb-1.5 block text-[14px] font-medium text-ink"
              >
                Message
              </label>
              <textarea
                id="contact-message"
                name="message"
                rows={4}
                value={values.message}
                onChange={(e) => setValues((v) => ({ ...v, message: e.target.value }))}
                aria-invalid={Boolean(errors.message)}
                aria-describedby={errors.message ? "contact-message-error" : undefined}
                placeholder="Tell us which residence type or level interests you."
                className="w-full border border-ink bg-white px-3 py-2.5 text-[15px] text-ink placeholder:text-ink/45"
              />
              {errors.message && (
                <p id="contact-message-error" className="mt-1 text-[14px] font-medium text-ink">
                  {errors.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              className="min-h-[48px] w-full cursor-pointer border border-ink bg-ink px-6 text-[14px] font-medium text-white transition-colors hover:bg-white hover:text-ink"
            >
              Send inquiry
            </button>
          </form>
        )}

        <div className="mt-6 border-t border-hairline pt-4 text-[14px] text-ink">
          <div>New Cairo, East Axis — By private appointment</div>
          <div>studio@sora-developments.example</div>
        </div>
      </div>
    </main>
  );
}
