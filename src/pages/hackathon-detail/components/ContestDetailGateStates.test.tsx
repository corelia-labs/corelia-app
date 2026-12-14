// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { ContestDetailLoadingCard } from "./ContestDetailGateStates";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it("draws the loading state in the shape of the detail page", () => {
  const container = document.createElement("div");
  const root = createRoot(container);
  act(() => root.render(<ContestDetailLoadingCard />));

  const status = container.querySelector('[role="status"]');
  expect(status?.querySelector(".mobile-bleed-surface")).not.toBeNull();
  expect(status?.querySelector('[data-slot="card"]')).toBeNull();
  act(() => root.unmount());
});
