import { MapPin, Phone, Navigation } from "lucide-react";
import { store, storeDirections, storeMapEmbed } from "../../../shared/store";

export function StoreLocation() {
  return <section className="container-page store-location" id="cua-hang" aria-labelledby="store-location-title">
    <div className="store-location-info">
      <span className="shop-eyebrow">GHÉ SHOP · CHỌN ĐỒ · RA SÂN</span>
      <h2 id="store-location-title">Cửa hàng tại Đà Nẵng</h2>
      <p>Ghé trực tiếp để xem sản phẩm và chọn dụng cụ phù hợp.</p>
      <address><MapPin size={20} aria-hidden="true" /><span>{store.address}</span></address>
      <a className="store-location-phone" href={`tel:${store.phone}`}><Phone size={20} aria-hidden="true" />{store.phone}</a>
      <a className="btn-primary" href={storeDirections} target="_blank" rel="noopener noreferrer"><Navigation size={18} aria-hidden="true" />Chỉ đường đến cửa hàng</a>
    </div>
    <iframe src={storeMapEmbed} title={`Bản đồ ${store.name} — ${store.address}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
  </section>;
}
