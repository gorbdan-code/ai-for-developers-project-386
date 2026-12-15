import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import App from "./App";

vi.mock("./api/generated/sdk.gen", () => ({
  getHealth: vi.fn().mockResolvedValue({ data: { status: "ok" } }),
}));

describe("App", () => {
  it("renders the application shell heading and backend status", async () => {
    render(<App />);

    expect(screen.getByRole("heading", { name: "Call Calendar" })).toBeInTheDocument();
    expect(await screen.findByText("Backend status: ok")).toBeInTheDocument();
  });
});
