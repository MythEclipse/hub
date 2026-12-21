import { createInertiaApp } from "@inertiajs/react";
import { StrictMode, type ComponentType } from "react";
import { createRoot } from "react-dom/client";
import "../css/app.css";
import { RootLayout } from "#/layouts/RootLayout";

void createInertiaApp({
  layout: () => RootLayout,
  resolve: (name) => {
    const pages = import.meta.glob("./pages/**/*.tsx", { eager: true }) as Record<
      string,
      { default: ComponentType }
    >;
    const page = pages[`./pages/${name}.tsx`];
    if (!page) throw new Error(`Unknown Inertia page: ${name}`);
    return page;
  },
  setup({ el, App, props }) {
    createRoot(el).render(
      <StrictMode>
        <App {...props} />
      </StrictMode>,
    );
  },
});
