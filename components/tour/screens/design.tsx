"use client";

import { useState } from "react";
import { CardArt } from "@/components/card-art";
import { designLabel } from "@/lib/occasions";
import { CardSteps, MockHostHeader, MockPage, MockPageHead } from "@/components/tour/screens/parts";
import type { ScreenProps } from "@/components/tour/screens/screen-props";

/** Scene 4: the design picker (components/card-form.tsx, "Design"), with the real card art. */
export function DesignScreen({ data, update, act, props }: ScreenProps) {
  const designs = Array.isArray(props.designs) ? (props.designs as string[]) : ["snowman", "christmas_tree"];
  const [picked, setPicked] = useState<string | null>(null);

  function pick(id: string) {
    if (picked) return;
    setPicked(id);
    update({ design: id });
    // A short beat so they see their choice light up before the next screen.
    window.setTimeout(() => act({ on: "click", target: "design-picked" }), 450);
  }

  return (
    <div className="min-h-full bg-cream">
      <MockHostHeader email={data.email} active="Cards" />
      <MockPage>
        <CardSteps current={1} />
        <div className="mt-5">
          <MockPageHead eyebrow="New card" title="Pick a design" subtitle="Your guests see this on their invitation." />
        </div>
        <div role="radiogroup" aria-label="Design" className="mx-auto mt-6 grid max-w-xl grid-cols-2 gap-4 @2xl:gap-6">
          {designs.map((id) => {
            const on = picked === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={on}
                data-tour={`design-${id}`}
                onClick={() => pick(id)}
                className={`flex flex-col items-center gap-2.5 rounded-2xl border-2 bg-cream-50 p-3 text-center text-sm font-semibold transition ${
                  on ? "border-berry bg-white shadow-card" : "border-line/70 hover:-translate-y-0.5 hover:border-pine/40"
                }`}
              >
                <CardArt design={id} className="aspect-square w-full rounded-xl" />
                {designLabel(id)}
              </button>
            );
          })}
        </div>
        <p className="mt-5 text-center text-xs text-muted">Plenty more designs to choose from when you make a real card.</p>
      </MockPage>
    </div>
  );
}
