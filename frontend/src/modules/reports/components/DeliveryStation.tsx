import { Link } from "react-router-dom";
import { TRACK_LABELS, trackStep } from "../../orders/services/orderLogic";
import station from "../assets/dash-station.svg";
import type { Delivery } from "../services/reportApi";
import { waitText } from "../services/reportLogic";

/** Parcels on their way and what to pack next. The bar counts finished steps of the order track, it is not an estimate. */
export function DeliveryStation({ delivery: { waiting, moving, next, shipping } }: { delivery: Delivery }) {
  const step = trackStep("shipping");
  return (
    <section className="rp-station">
      <header>
        <div>
          <h2>Trạm đóng gói & giao hàng</h2>
          <p>
            {moving} đơn đang giao • {waiting} đơn chờ gửi
          </p>
        </div>
        <img src={station} alt="" />
      </header>
      <div>
        {shipping.map((parcel) => (
          <Link key={parcel.id} className="rp-parcel" to={`/admin/orders/${parcel.id}`}>
            <p>
              <strong>
                {parcel.carrier || "Đang giao"} • {parcel.customer_name}
              </strong>
              <b>
                {step + 1}/{TRACK_LABELS.length}
              </b>
            </p>
            <span>
              {[
                parcel.code,
                parcel.tracking_code && `Vận đơn ${parcel.tracking_code}`,
                `gửi ${waitText(parcel.since)} trước`,
              ]
                .filter(Boolean)
                .join(" • ")}
            </span>
            <i>
              <i style={{ width: `${((step + 1) / TRACK_LABELS.length) * 100}%` }} />
            </i>
          </Link>
        ))}
        {!shipping.length && <p className="rp-empty">Chưa có đơn nào đang giao.</p>}
        <div className="rp-next">
          <h3>Chờ gửi tiếp theo</h3>
          {!next.length && <p className="rp-empty">Không có đơn nào chờ gửi.</p>}
          <ol>
            {next.map((parcel) => (
              <li key={parcel.id}>
                <Link to={`/admin/orders/${parcel.id}`}>
                  {parcel.code} • {parcel.items} sản phẩm
                </Link>
                <small className={parcel.cancel_requested ? "is-urgent" : undefined}>
                  {parcel.cancel_requested ? "Khách yêu cầu hủy" : `Chờ ${waitText(parcel.since)}`}
                </small>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
