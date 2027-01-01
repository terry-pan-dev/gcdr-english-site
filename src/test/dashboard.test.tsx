import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeAll, expect, it, vi } from "vitest";

const { posts, members } = vi.hoisted(() => ({
  posts: vi.fn(),
  members: vi.fn(),
}));

vi.mock("../lib/admin-api", () => ({
  blogApi: { list: posts },
  memberApi: { list: members },
  mediaApi: { list: async () => ({ data: { media: [] } }) },
}));

import { DashboardLayout } from "../components/admin/DashboardLayout";

beforeAll(() => {
  window.matchMedia ??= (() => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as never;
});

it("shows the posts, opens the members without a wait, and loads the editor", async () => {
  posts.mockResolvedValue({
    data: {
      blogs: [
        {
          id: "a",
          title: "First post",
          author: "A",
          date: "2026-01-01",
          category: "News",
          excerpt: "",
          publish: true,
        },
      ],
    },
  });
  members.mockResolvedValueOnce({
    data: {
      members: [
        {
          id: "m",
          email: "m@example.com",
          name: "Member One",
          status: "active",
          createdAt: "2026-01-01T00:00:00Z",
          hasPassword: false,
        },
      ],
    },
  });
  render(<DashboardLayout />);
  await screen.findByText("First post");
  await waitFor(() => expect(members).toHaveBeenCalledTimes(1));
  await members.mock.results[0].value;

  // The second request never ends, so the names come from the first one
  members.mockReturnValue(new Promise(() => {}));
  fireEvent.click(screen.getByText("Members"));
  expect(screen.getByText("Member One")).toBeTruthy();
  expect(members).toHaveBeenCalledTimes(2);

  fireEvent.click(screen.getByText("New Blog Post"));
  expect(
    await screen.findByText("Save", { exact: false }, { timeout: 4000 }),
  ).toBeTruthy();
});
