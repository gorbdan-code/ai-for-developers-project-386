import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import { describe, expect, it } from "vitest";
import App from "./App";

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}</output>;
}

function BackControl() {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate(-1)}>
      Back
    </button>
  );
}

function renderApp(initialEntries: string[] = ["/"], { withBackControl = false } = {}) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <App />
      <LocationProbe />
      {withBackControl ? <BackControl /> : null}
    </MemoryRouter>,
  );
}

describe("App", () => {
  it("shows the welcome page with heading, description and booking button", () => {
    renderApp(["/"]);

    expect(screen.getByRole("heading", { name: "Календарь звонков" })).toBeInTheDocument();
    expect(
      screen.getByText(
        "Сервис записи гостей на встречи с владельцем календаря. Выберите тип встречи и свободный слот — регистрация не нужна.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Записаться на встречу" })).toBeInTheDocument();
    expect(screen.queryByRole("banner")).not.toBeInTheDocument();
  });

  it("opens the booking page when the button is clicked", async () => {
    const user = userEvent.setup();
    renderApp(["/"]);

    await user.click(screen.getByRole("button", { name: "Записаться на встречу" }));

    expect(screen.getByTestId("location")).toHaveTextContent("/booking");
    expect(screen.getByRole("heading", { name: "Запись на встречу" })).toBeInTheDocument();
  });

  it("opens the booking page with keyboard activation", async () => {
    const user = userEvent.setup();
    renderApp(["/"]);

    await user.tab();
    expect(screen.getByRole("button", { name: "Записаться на встречу" })).toHaveFocus();
    await user.keyboard("{Enter}");

    expect(screen.getByTestId("location")).toHaveTextContent("/booking");
    expect(screen.getByRole("heading", { name: "Запись на встречу" })).toBeInTheDocument();
  });

  it("shows the booking page header and heading", () => {
    renderApp(["/booking"]);

    expect(screen.getByRole("banner")).toHaveTextContent("Календарь звонков");
    expect(screen.getByRole("heading", { name: "Запись на встречу" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveTextContent(/^Запись на встречу$/);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("returns from the booking page to the welcome page via the header link", async () => {
    const user = userEvent.setup();
    renderApp(["/booking"]);

    const headerLink = within(screen.getByRole("banner")).getByRole("link", {
      name: "Календарь звонков",
    });
    expect(headerLink).toHaveAttribute("href", "/");

    await user.click(headerLink);

    expect(screen.getByTestId("location")).toHaveTextContent("/");
    expect(screen.getByRole("heading", { name: "Календарь звонков" })).toBeInTheDocument();
  });

  it("redirects an unknown address to the welcome page", () => {
    renderApp(["/unknown"]);

    expect(screen.getByTestId("location")).toHaveTextContent("/");
    expect(screen.getByRole("heading", { name: "Календарь звонков" })).toBeInTheDocument();
  });

  it("does not return to an unknown address when going back after redirect", async () => {
    const user = userEvent.setup();
    renderApp(["/booking", "/unknown"], { withBackControl: true });

    expect(screen.getByTestId("location")).toHaveTextContent("/");
    await user.click(screen.getByRole("button", { name: "Back" }));

    expect(screen.getByTestId("location")).toHaveTextContent("/booking");
  });
});
