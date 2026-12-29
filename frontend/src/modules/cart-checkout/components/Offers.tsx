import { Clock, TicketPercent, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { money } from "../../../shared/ui/format";
import { countdown, suggestion, type Offer } from "../services/offerLogic";

type Props = {
  offers: Offer[];
  /** The code in use, if any. */
  applied: string | null;
  busy: boolean;
  /** Opens the list by itself, once per visit, when a code can be used right away. */
  autoOpen?: boolean;
  onApply: (code: string) => void;
  /** A golden hour just ended: the offers have to be fetched again. */
  onExpire: () => void;
};

/** Points out the best code and opens the list of all of them. */
export function Offers({ offers, applied, busy, autoOpen = false, onApply, onExpire }: Props) {
  const [open, setOpen] = useState(false);
  const best = suggestion(offers, applied);
  const popupCode = autoOpen && !applied && best?.state === "ready" ? best.code : null;
  useEffect(() => {
    if (!popupCode) return;
    const seen = `offer-popup-${popupCode}`;
    if (sessionStorage.getItem(seen)) return;
    sessionStorage.setItem(seen, "1");
    setOpen(true);
  }, [popupCode]);

  if (!offers.length) return null;
  return (
    <div className="cc-offers">
      {best && (
        <div className={best.golden_hour?.is_open ? "cc-offer-tip is-golden" : "cc-offer-tip"}>
          <TicketPercent size={20} />
          <p>
            {best.state === "ready" ? (
              <>
                Dùng mã <strong>{best.code}</strong> để giảm <strong>{money(best.discount)}</strong>
              </>
            ) : (
              <>
                Mua thêm <strong>{money(best.missing)}</strong> để dùng mã <strong>{best.code}</strong>, giảm{" "}
                {money(best.discount)}
              </>
            )}
            <TimeLeft offer={best} onExpire={onExpire} />
          </p>
          {best.state === "ready" && (
            <button type="button" disabled={busy} onClick={() => onApply(best.code)}>
              Dùng mã
            </button>
          )}
        </div>
      )}
      <button type="button" className="cc-link" onClick={() => setOpen(true)}>
        Xem {offers.length} mã ưu đãi
      </button>
      {open && (
        <OfferDialog
          offers={offers}
          applied={applied}
          busy={busy}
          onExpire={onExpire}
          onClose={() => setOpen(false)}
          onApply={(code) => {
            onApply(code);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

function OfferDialog({
  offers,
  applied,
  busy,
  onApply,
  onExpire,
  onClose,
}: Omit<Props, "autoOpen"> & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  const golden = offers.find((offer) => offer.state === "ready" && offer.golden_hour);

  return (
    <dialog ref={dialog} className="cc-offer-dialog" aria-labelledby="offer-title" onClose={onClose}>
      <header className={golden ? "is-golden" : undefined}>
        <div>
          <h2 id="offer-title">{golden ? "Đang trong giờ vàng" : "Mã ưu đãi cho bạn"}</h2>
          <p>Mỗi đơn dùng một mã. Mã giảm nhiều nhất nằm trên cùng.</p>
        </div>
        <button type="button" aria-label="Đóng" onClick={onClose}>
          <X size={20} />
        </button>
      </header>
      <ul>
        {offers.map((offer) => (
          <li key={offer.code} className={`is-${offer.state}`}>
            <b>{offer.percent ? `${offer.percent}%` : `${offer.discount / 1000}K`}</b>
            <div>
              <strong>{offer.code}</strong>
              <span>
                {offer.name}, đơn từ {money(offer.min_order)}
              </span>
              <OfferNote offer={offer} />
              <TimeLeft offer={offer} onExpire={onExpire} />
            </div>
            {offer.code === applied ? (
              <em>Đang dùng</em>
            ) : (
              offer.state === "ready" && (
                <button type="button" disabled={busy} onClick={() => onApply(offer.code)}>
                  Dùng mã
                </button>
              )
            )}
          </li>
        ))}
      </ul>
    </dialog>
  );
}

function OfferNote({ offer }: { offer: Offer }) {
  if (offer.state === "ready") return <span>Giảm {money(offer.discount)} cho đơn này</span>;
  if (offer.state === "locked") return <span>Mua thêm {money(offer.missing)} để dùng</span>;
  return (
    <span>
      Giờ vàng {offer.golden_hour?.hours}, mở lúc {offer.golden_hour?.starts}
    </span>
  );
}

/** Countdown to the end of an open golden hour. */
function TimeLeft({ offer: { golden_hour }, onExpire }: { offer: Offer; onExpire: () => void }) {
  const total = golden_hour?.closes_in ?? null;
  const [left, setLeft] = useState(total);
  const expire = useRef(onExpire);
  useEffect(() => {
    expire.current = onExpire;
  });
  useEffect(() => {
    if (total === null) return;
    const end = Date.now() + total * 1000;
    const tick = () => {
      const seconds = (end - Date.now()) / 1000;
      setLeft(seconds);
      if (seconds > 0) return;
      clearInterval(timer);
      expire.current();
    };
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [total]);

  if (total === null) return null;
  return (
    <small className="cc-offer-time">
      <Clock size={14} /> Giờ vàng còn {countdown(left ?? total)}
    </small>
  );
}
