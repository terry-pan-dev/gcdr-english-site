import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MantraManager } from "../components/admin/MantraManager";
import { SidebarProvider } from "../components/ui/sidebar";
import { mantraApi } from "../lib/admin-api";

vi.mock("../lib/admin-api", () => {
  const person = { today: 0, since: "2026-01-01", zone: "", hidden: false };
  const member = { name: "Cat", status: "active", createdAt: "" };
  return {
    mantraApi: {
      list: async () => ({
        data: {
          goal: 1000,
          total: 60,
          today: 0,
          people: [
            { ...person, id: "p1", name: "Cat", total: 50, isMember: false },
            { ...person, id: "m2", name: "Cat", total: 10, isMember: true },
          ],
        },
      }),
      change: vi.fn(async () => ({ data: {} })),
    },
    memberApi: {
      list: async () => ({
        data: {
          members: [
            { ...member, id: "m1", email: "cat1@example.com" },
            { ...member, id: "m2", email: "cat2@example.com" },
            { ...member, id: "m3", email: "dog@example.com", name: "Dog" },
          ],
        },
      }),
    },
  };
});

afterEach(cleanup);

it("connects a person without an account to the selected member", async () => {
  render(
    <SidebarProvider>
      <MantraManager />
    </SidebarProvider>,
  );
  // Only the person without an account has the button
  fireEvent.click(await screen.findByText("Connect to a member"));

  // The search starts with the name of the person
  await screen.findByText(/cat1@example.com/);
  expect(screen.queryByText(/dog@example.com/)).toBeNull();
  const save = screen.getByRole("button", { name: "Connect" });
  expect(save).toHaveProperty("disabled", true);

  fireEvent.click(screen.getByLabelText(/cat2@example.com.*total of 10/));
  await act(async () => void fireEvent.click(save));
  expect(mantraApi.change).toHaveBeenCalledWith("p1", { memberId: "m2" });
});
