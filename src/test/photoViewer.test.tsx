import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { PhotoViewer } from "../components/Gallery";

it("opens the selected rendering and navigates back to the hero", () => {
  const photos = ["Interior", "Entrance"].map((alt) => ({
    alt,
    src: "/" + alt,
    thumbnail: "/small/" + alt,
    width: 800,
    height: 450,
  }));
  const prototype = HTMLDialogElement.prototype;
  const original = Object.getOwnPropertyDescriptors(prototype);
  prototype.showModal = function () {
    this.open = true;
  };
  prototype.close = function () {
    this.open = false;
  };
  try {
    render(
      <PhotoViewer title="Hall" photos={photos}>
        <a href="/Entrance">
          <img src="/small/Entrance" alt="Entrance" />
        </a>
      </PhotoViewer>,
    );
    fireEvent.click(screen.getByAltText("Entrance"));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByAltText("Entrance")).toHaveAttribute(
      "src",
      "/Entrance",
    );
    fireEvent.keyDown(dialog, { key: "ArrowLeft" });
    expect(within(dialog).getByAltText("Interior")).toHaveAttribute(
      "src",
      "/Interior",
    );
    fireEvent.click(screen.getByLabelText("Close photo viewer"));
    expect(screen.queryByRole("dialog")).toBeNull();
  } finally {
    Reflect.deleteProperty(prototype, "showModal");
    Reflect.deleteProperty(prototype, "close");
    Object.defineProperties(prototype, original);
  }
});
