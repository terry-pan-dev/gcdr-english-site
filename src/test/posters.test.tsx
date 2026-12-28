import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { allPosters, Posters } from "../components/Posters";

const images = Object.fromEntries(
  allPosters.map(({ image }) => [
    image,
    {
      src: `/small/${image}`,
      srcSet: `/small/${image} 400w`,
      width: 1000,
      height: 1500,
      full: `/full/${image}`,
    },
  ]),
);

describe("poster lightbox", () => {
  it("keeps image clicks interactive and closes from the surrounding image area", () => {
    render(<Posters images={images} />);

    fireEvent.click(screen.getByAltText("53 Visits"));
    const lightboxImage = screen.getAllByAltText("53 Visits")[0];

    fireEvent.click(lightboxImage);
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();

    const imageArea = lightboxImage.parentElement?.parentElement;
    expect(imageArea).not.toBeNull();
    Object.defineProperty(imageArea!, "setPointerCapture", {
      value: () => undefined,
    });

    fireEvent.pointerDown(lightboxImage, { pointerId: 1 });
    fireEvent.click(imageArea!);
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();

    fireEvent.pointerDown(imageArea!, { pointerId: 2 });
    fireEvent.click(imageArea!);

    expect(
      screen.queryByRole("button", { name: "Close" }),
    ).not.toBeInTheDocument();
  });

  it("uses the small copy on the board and the large copy in the lightbox", () => {
    render(<Posters images={images} />);

    const card = screen.getByAltText("53 Visits");
    expect(card).toHaveAttribute("src", "/small/53Visits.webp");
    expect(card).toHaveAttribute("srcset", "/small/53Visits.webp 400w");

    fireEvent.click(card);
    expect(screen.getAllByAltText("53 Visits")[0]).toHaveAttribute(
      "src",
      "/full/53Visits.webp",
    );
  });
});
