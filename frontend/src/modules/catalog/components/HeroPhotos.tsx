import { useEffect, useState } from "react";

const photos = [
  { slug: "yonex-astrox-100zz", name: "Vợt Yonex Astrox 100ZZ" },
  { slug: "kumpoo-kh-g712", name: "Giày cầu lông Kumpoo KH G712" },
  { slug: "ba-sao", name: "Ống cầu Ba Sao" },
  { slug: "kamito-elite-max", name: "Túi vợt Kamito Elite Max" },
];

export function HeroPhotos() {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % photos.length), 2000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section className="hero-photos" aria-label="Ảnh dụng cụ cầu lông" aria-roledescription="trình chiếu">
      {photos.map((photo, position) => (
        <img key={photo.slug} src={`/images/products/large/${photo.slug}.webp`} alt={photo.name}
          className={position === index ? "is-current" : ""} aria-hidden={position !== index} decoding="async" />
      ))}
    </section>
  );
}
