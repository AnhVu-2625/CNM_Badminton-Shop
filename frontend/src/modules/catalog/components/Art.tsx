import { useId, useState } from "react";

import type { Product } from "../../../types/index";

export function ProductArt({
  product,
  hero = false,
}: {
  product?: Partial<Omit<Product, "category">> & {
    category?: { slug: string };
  };
  hero?: boolean;
}) {
  const uid = useId().replace(/:/g, ""),
    color = product?.specs?.color || "#b6e765";

  const [failed, setFailed] = useState("");

  const cat = product?.category?.slug || "vot-cau-long";

  const photo = product?.thumbnail || product?.images?.find((image) => image.is_primary)?.path || product?.images?.[0]?.path;

  if (photo && failed !== photo)
    return (
      <img
        className="product-photo"
        src={photo}
        alt={product?.name || ""}
        loading={hero ? "eager" : "lazy"}
        decoding="async"
        onError={() => setFailed(photo)}
      />
    );

  return (
    <svg
      viewBox="0 0 360 400"
      className={hero ? "racket-art hero-racket" : "racket-art"}
      role="img"
      aria-label={
        product ? `Minh họa ${product.name}` : "Minh họa vợt cầu lông"
      }
    >
      <defs>
        <linearGradient id={uid + "frame"} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor={color} />
          <stop offset=".5" stopColor={hero ? "#e9ffa5" : "#253d35"} />
          <stop offset="1" stopColor={color} />
        </linearGradient>

        <pattern
          id={uid + "net"}
          width="11"
          height="11"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M11 0H0V11"
            fill="none"
            stroke={hero ? "#e9f3db" : "#849087"}
            strokeWidth=".7"
            opacity=".7"
          />
        </pattern>

        <pattern
          id={uid + "grip"}
          width="10"
          height="9"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-12)"
        >
          <rect width="10" height="9" fill="#1e2825" />
          <path d="M0 1H10" stroke="#526157" strokeWidth="1.8" />
        </pattern>

        <filter id={uid + "shadow"}>
          <feGaussianBlur stdDeviation="8" />
        </filter>
      </defs>

      <ellipse
        cx="180"
        cy="371"
        rx="90"
        ry="10"
        fill="#183a27"
        opacity=".12"
        filter={`url(#${uid}shadow)`}
      />

      {cat === "vot-cau-long" ? (
        <g transform="rotate(26 180 200)">
          <path d="M180 204V305" stroke="#243e31" strokeWidth="6" />
          <path d="M181 202V304" stroke={color} strokeWidth="2" />

          <ellipse
            cx="180"
            cy="118"
            rx="66"
            ry="89"
            fill={`url(#${uid}net)`}
            stroke="#172f25"
            strokeWidth="9"
          />

          <ellipse
            cx="180"
            cy="118"
            rx="66"
            ry="89"
            fill="none"
            stroke={`url(#${uid}frame)`}
            strokeWidth="5"
          />

          <path
            d="M118 92Q124 54 153 37M208 198Q237 180 245 145"
            fill="none"
            stroke={hero ? "#fffbdc" : "#e4c16c"}
            strokeWidth="5"
          />

          <path
            d="M151 136Q180 159 210 136M151 144Q180 167 210 144"
            fill="none"
            stroke={color}
            strokeWidth="1.7"
            opacity=".8"
          />

          <rect
            x="173"
            y="299"
            width="14"
            height="70"
            rx="4"
            fill={`url(#${uid}grip)`}
          />
          <rect x="171" y="363" width="18" height="8" rx="2" fill={color} />

          <text
            x="184"
            y="278"
            fontSize="6"
            fill={hero ? "#d5eab9" : "#56735e"}
            transform="rotate(-90 184 278)"
          >
            BADMINTON / PERFORMANCE
          </text>
        </g>
      ) : cat === "giay-cau-long" ? (
        <g transform="translate(20 92) rotate(-12 160 120)">
          <path
            d="M25 149Q45 118 50 62L90 77 124 126 180 130 218 155 288 171Q311 178 303 203H41Q13 190 25 149Z"
            fill={color}
            stroke="#233d33"
            strokeWidth="3"
          />
          <path
            d="M25 183Q156 202 306 188L304 214Q159 229 37 210Z"
            fill="#f6f4e8"
            stroke="#c3c6b5"
            strokeWidth="3"
          />
          <path
            d="M124 131L199 162M114 140L186 174M111 152L163 178"
            stroke="#faf9ef"
            strokeWidth="8"
          />
          <path
            d="M73 124L113 179 148 171 187 193 212 182 152 148 112 159 94 128"
            fill="#fff"
            opacity=".8"
          />
          <path d="M34 207H300" stroke="#394940" strokeWidth="4" />
        </g>
      ) : cat === "ao-quan-the-thao" ? (
        <g>
          <path
            d="M120 78L155 65Q180 90 205 65L242 78 296 130 258 178 235 157V324H124V157L101 178 63 130Z"
            fill={color}
          />
          <path
            d="M155 66Q180 115 205 66"
            fill="none"
            stroke="#dbe9df"
            strokeWidth="7"
          />
          <path
            d="M130 205L230 138M130 232L230 165"
            stroke="#a9c990"
            strokeWidth="10"
            opacity=".7"
          />
          <text x="166" y="146" fill="white" fontSize="13" fontWeight="700">
            BS
          </text>
        </g>
      ) : cat === "qua-cau-long" ? (
        <g transform="rotate(20 180 200)">
          {[-60, -40, -20, 0, 20, 40, 60].map((a) => (
            <path
              key={a}
              d="M166 266L135 96Q148 75 163 99L192 264Z"
              transform={`rotate(${a} 180 275)`}
              fill="#faf9f1"
              stroke="#b5b9a8"
              strokeWidth="1.5"
            />
          ))}
          <path
            d="M149 260H211V291Q180 330 149 291Z"
            fill="#e4dbc0"
            stroke="#aaa58f"
            strokeWidth="2"
          />
          <path d="M149 264H211" stroke={color} strokeWidth="9" />
        </g>
      ) : (
        <g>
          <rect x="92" y="94" width="176" height="215" rx="30" fill={color} />
          <path
            d="M139 96V77Q180 40 221 77V96"
            fill="none"
            stroke="#263c31"
            strokeWidth="10"
          />
          <rect
            x="108"
            y="168"
            width="144"
            height="110"
            rx="18"
            fill="#fff"
            opacity=".16"
          />
          <path
            d="M131 213L162 244 226 180"
            fill="none"
            stroke="#f6f3da"
            strokeWidth="8"
          />
          <text x="151" y="142" fill="#fff" fontSize="15" fontWeight="700">
            COURT KIT
          </text>
        </g>
      )}
    </svg>
  );
}
