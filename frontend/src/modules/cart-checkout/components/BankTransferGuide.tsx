import { money } from "../../../shared/ui/format";
import type { BankTransferInfo } from "../services/cartApi";
import "../cart-checkout.css";

/** What to type into the banking app. Shown right after ordering and on the order page until the shop has the money. */
export function BankTransferGuide({ info }: { info: BankTransferInfo }) {
  const deadline = new Date(info.pay_before).toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  return (
    <section className="cc-transfer">
      <h2>Thông tin chuyển khoản</h2>
      <dl>
        <dt>Ngân hàng</dt>
        <dd>{info.bank}</dd>
        <dt>Số tài khoản</dt>
        <dd>{info.account_number}</dd>
        <dt>Chủ tài khoản</dt>
        <dd>{info.account_name}</dd>
        <dt>Số tiền</dt>
        <dd>{money(info.amount)}</dd>
        <dt>Nội dung</dt>
        <dd>{info.content}</dd>
      </dl>
      <p>Ghi đúng nội dung để shop nhận ra đơn. Chuyển trước {deadline}, quá hạn đơn tự hủy.</p>
    </section>
  );
}
