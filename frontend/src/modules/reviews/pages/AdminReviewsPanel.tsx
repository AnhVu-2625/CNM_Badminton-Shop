import { Check, EyeOff, RefreshCw, ShieldAlert, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { isPreviewableMedia, isVideoMedia } from "../../../shared/media";
import "../../../shared/styles/management.css";
import "../reviews.css";
import {
  type ReviewItem,
  type ReviewStatus,
  deleteReview,
  extractReviewError,
  fetchAdminReviews,
  moderateReviewStatus,
} from "../services/reviewsApi";

const STATUS_LABEL: Record<ReviewStatus, string> = {
  approved: "Hiển thị",
  pending: "Chờ duyệt",
  hidden: "Đang ẩn",
};

export function AdminReviewsPanel() {
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [ratingFilter, setRatingFilter] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErr("");
    try {
      const res = await fetchAdminReviews({
        status: statusFilter,
        rating: ratingFilter,
        q,
        page,
        per_page: 15,
      });
      setItems(res.data);
      setLastPage(res.last_page);
      setTotal(res.total);
    } catch (e) {
      setErr(
        extractReviewError(
          e,
          "Không thể tải danh sách đánh giá (chỉ Admin có quyền kiểm duyệt).",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter, ratingFilter, q, page]);

  useEffect(() => {
    load();
  }, [load]);

  const setStatus = async (reviewId: number, next: ReviewStatus) => {
    setBusyId(reviewId);
    setErr("");
    setMsg("");
    try {
      await moderateReviewStatus(reviewId, next);
      setMsg(`Đã chuyển đánh giá #${reviewId} sang trạng thái "${STATUS_LABEL[next]}".`);
      await load();
    } catch (e) {
      setErr(extractReviewError(e, "Không thể cập nhật trạng thái đánh giá."));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (reviewId: number) => {
    if (!window.confirm(`Xóa vĩnh viễn đánh giá #${reviewId}?`)) return;
    setBusyId(reviewId);
    setErr("");
    setMsg("");
    try {
      const res = await deleteReview(reviewId);
      setMsg(res);
      await load();
    } catch (e) {
      setErr(extractReviewError(e, "Không thể xóa đánh giá."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="mg-card">
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
          marginBottom: 14,
        }}
      >
        <div>
          <h2 style={{ margin: 0, color: "#102a43" }}>
            Kiểm duyệt đánh giá sản phẩm ({total})
          </h2>
          <p style={{ margin: "4px 0 0", fontSize: 13.5, color: "#52606d" }}>
            Chỉ Admin có quyền duyệt, ẩn hoặc xóa đánh giá vi phạm. Đánh giá bị
            ẩn/chờ duyệt không hiển thị công khai và không tính vào điểm trung
            bình.
          </p>
        </div>
        <button
          type="button"
          className="reviews-btn-sm"
          onClick={load}
          disabled={loading}
        >
          <RefreshCw size={14} /> Làm mới
        </button>
      </div>

      <div className="reviews-admin-filters">
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder="Tìm theo nội dung, tên hoặc email..."
          aria-label="Tìm kiếm đánh giá"
        />
        <select
          value={statusFilter}
          aria-label="Lọc theo trạng thái"
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Tất cả trạng thái</option>
          <option value="pending">Chờ duyệt</option>
          <option value="approved">Đang hiển thị</option>
          <option value="hidden">Đang ẩn</option>
        </select>
        <select
          value={ratingFilter}
          aria-label="Lọc theo số sao"
          onChange={(e) => {
            setRatingFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Tất cả số sao</option>
          <option value="5">5 sao</option>
          <option value="4">4 sao</option>
          <option value="3">3 sao</option>
          <option value="2">2 sao</option>
          <option value="1">1 sao</option>
        </select>
      </div>

      {msg && <div className="reviews-feedback-ok">{msg}</div>}
      {err && (
        <div className="reviews-feedback-err">
          <ShieldAlert size={15} style={{ verticalAlign: "middle", marginRight: 6 }} />
          {err}
        </div>
      )}

      <div
        className="reviews-table-wrap"
        tabIndex={0}
        role="region"
        aria-label="Bảng kiểm duyệt đánh giá có thể cuộn ngang"
        style={{ marginTop: 12 }}
      >
        <table className="mg-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Sản phẩm</th>
              <th>Khách hàng</th>
              <th>Sao</th>
              <th>Nội dung</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="mg-empty">
                  Đang tải danh sách đánh giá...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={7} className="mg-empty">
                  Không có đánh giá phù hợp bộ lọc.
                </td>
              </tr>
            ) : (
              items.map((rev) => {
                const isBusy = busyId === rev.id;
                return (
                  <tr key={rev.id}>
                    <td>#{rev.id}</td>
                    <td>
                      <strong>
                        {rev.product?.name || `SP #${rev.product_id}`}
                      </strong>
                    </td>
                    <td>
                      <div>{rev.user?.name || `User #${rev.user_id}`}</div>
                      {rev.user?.email && (
                        <small style={{ color: "#627d98" }}>
                          {rev.user.email}
                        </small>
                      )}
                    </td>
                    <td>
                      <strong>{rev.rating}/5</strong>
                    </td>
                    <td style={{ maxWidth: 320, whiteSpace: "pre-wrap" }}>
                      <div>{rev.content || <em>(Không có nhận xét)</em>}</div>
                      {rev.images && rev.images.length > 0 && (
                        <div className="review-images" style={{ marginTop: 6 }}>
                          {rev.images.map((img, idx) =>
                            isPreviewableMedia(img) ? (
                              <button
                                key={idx}
                                type="button"
                                className="review-img-btn"
                                style={{ width: 48, height: 48 }}
                                aria-label={`${isVideoMedia(img) ? "Phát video" : "Xem ảnh"} đánh giá ${idx + 1}`}
                                onClick={() => setLightboxSrc(img)}
                              >
                                {isVideoMedia(img) ? (
                                  <>
                                    <video src={img} muted playsInline preload="metadata" aria-label={`Video đánh giá ${idx + 1}`} />
                                    <span className="review-media-badge">▶</span>
                                  </>
                                ) : (
                                  <img src={img} alt={`Ảnh đánh giá ${idx + 1}`} />
                                )}
                              </button>
                            ) : (
                              <span key={idx} className="review-image-tag">
                                {img}
                              </span>
                            ),
                          )}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className={`review-status-pill ${rev.status}`}>
                        {STATUS_LABEL[rev.status]}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {rev.status !== "approved" && (
                          <button
                            type="button"
                            className="reviews-btn-sm primary"
                            disabled={isBusy}
                            onClick={() => setStatus(rev.id, "approved")}
                          >
                            <Check size={13} /> Duyệt
                          </button>
                        )}
                        {rev.status !== "hidden" && (
                          <button
                            type="button"
                            className="reviews-btn-sm"
                            disabled={isBusy}
                            onClick={() => setStatus(rev.id, "hidden")}
                          >
                            <EyeOff size={13} /> Ẩn
                          </button>
                        )}
                        <button
                          type="button"
                          className="reviews-btn-sm danger"
                          disabled={isBusy}
                          onClick={() => remove(rev.id)}
                        >
                          <Trash2 size={13} /> Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {lastPage > 1 && (
        <div className="reviews-pagination">
          <button
            type="button"
            className="reviews-btn-sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            ← Trước
          </button>
          <span>
            Trang {page} / {lastPage}
          </span>
          <button
            type="button"
            className="reviews-btn-sm"
            disabled={page >= lastPage}
            onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
          >
            Sau →
          </button>
        </div>
      )}
      {lightboxSrc && (
        <div
          className="reviews-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Xem ảnh hoặc phát video đánh giá"
          onClick={() => setLightboxSrc(null)}
        >
          <button
            type="button"
            className="reviews-lightbox-close"
            aria-label="Đóng ảnh phóng to"
            onClick={() => setLightboxSrc(null)}
          >
            <X size={20} />
          </button>
          {isVideoMedia(lightboxSrc) ? (
            <video src={lightboxSrc} controls playsInline onClick={(e) => e.stopPropagation()} />
          ) : (
            <img
              src={lightboxSrc}
              alt="Ảnh đánh giá phóng to"
              onClick={(e) => e.stopPropagation()}
            />
          )}
        </div>
      )}
    </section>
  );
}
