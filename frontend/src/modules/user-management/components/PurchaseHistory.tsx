import { useEffect, useState } from "react";
import { api } from "../../../services/api";
import { authError } from "../../authentication/services/errors";

type Order = { id: number; code: string; status: string; payment_status: string; total: string; items_count: number; placed_at: string | null; created_at: string; deleted_at: string | null };
type History = { data: Order[]; last_page: number; total: number; summary: { orders_count: number; completed_count: number; completed_total: string } };
const statuses: Record<string, string> = { pending: "Chờ xác nhận", confirmed: "Đã xác nhận", processing: "Đang chuẩn bị", shipping: "Đang giao", completed: "Hoàn tất", cancelled: "Đã hủy", returned: "Đã trả hàng" };
const payments: Record<string, string> = { unpaid: "Chưa thanh toán", pending: "Chờ thanh toán", paid: "Đã thanh toán", failed: "Thất bại", refunded: "Đã hoàn tiền", partial_refund: "Hoàn tiền một phần" };
const money = (n: string) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(Number(n));
export function PurchaseHistory({ id, name, onClose }: { id: number; name: string; onClose: () => void }) {
  const [page, setPage] = useState(1);
  const [history, setHistory] = useState<History | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let current = true;
    api.get(`/admin/users/${id}/purchase-history`, { params: { page } }).then(r => { if (current) setHistory(r.data); })
      .catch(e => { if (current) setError(authError(e)); }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [id, page]);
  const changePage = (next: number) => { setLoading(true); setError(""); setPage(next); };
  return <section className="tv1-card" aria-label="Lịch sử mua của khách hàng">
    <h3>Lịch sử mua · {name}</h3>
    <div className="tv1-actions"><button type="button" onClick={onClose}>Đóng lịch sử</button></div>
    {error ? <p role="alert" className="tv1-note tv1-error">{error}</p> : loading ? <p role="status">Đang tải lịch sử mua...</p> : history && <>
      <p>{history.summary.orders_count} đơn · {history.summary.completed_count} đơn hoàn tất · Tổng giá trị đơn hoàn tất: <strong>{money(history.summary.completed_total)}</strong></p>
      <p>Giá trị trên chưa khấu trừ các khoản hoàn tiền. Lịch sử được xác định theo tài khoản sở hữu đơn.</p>
      {!history.data.length ? <p>Khách hàng chưa có đơn hàng.</p> : <div className="tv1-table" tabIndex={0} role="region" aria-label="Đơn hàng của khách"><table><thead><tr><th>Mã đơn</th><th>Ngày đặt</th><th>Trạng thái</th><th>Thanh toán</th><th>Số dòng hàng</th><th>Tổng tiền</th></tr></thead><tbody>
        {history.data.map(o => <tr key={o.id}><td>{o.code}{o.deleted_at && <small>Đã lưu trữ</small>}</td><td>{new Date(o.placed_at || o.created_at).toLocaleDateString("vi-VN")}</td><td>{statuses[o.status] || o.status}</td><td>{payments[o.payment_status] || o.payment_status}</td><td>{o.items_count}</td><td>{money(o.total)}</td></tr>)}
      </tbody></table></div>}
      <div className="tv1-actions"><button disabled={page <= 1} onClick={() => changePage(page - 1)}>Trang trước</button><span>Trang {page}/{history.last_page}</span><button disabled={page >= history.last_page} onClick={() => changePage(page + 1)}>Trang sau</button></div>
    </>}
  </section>;
}
