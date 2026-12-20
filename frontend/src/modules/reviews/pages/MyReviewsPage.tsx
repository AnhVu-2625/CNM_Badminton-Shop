import { Edit3, Star, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "../reviews.css";
import {
  type EligibleReviewOrderItem,
  type ReviewItem,
  type ReviewStatus,
  createReview,
  deleteReview,
  extractReviewError,
  fetchEligibleReviews,
  fetchMyReviews,
  parseImageLines,
  updateReview,
} from "../services/reviewsApi";

const STATUS_LABEL: Record<ReviewStatus, string> = {
  approved: "Đang hiển thị",
  pending: "Chờ duyệt lại",
  hidden: "Đã ẩn bởi Admin",
};

export function MyReviewsPage() {
  const [eligible, setEligible] = useState<EligibleReviewOrderItem[]>([]);
  const [mine, setMine] = useState<ReviewItem[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const [activeEligible, setActiveEligible] =
    useState<EligibleReviewOrderItem | null>(null);
  const [rating, setRating] = useState(5);
  const [content, setContent] = useState("");
  const [imagesText, setImagesText] = useState("");
  const [busy, setBusy] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editRating, setEditRating] = useState(5);
  const [editContent, setEditContent] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErr("");
    try {
      const [elig, myRes] = await Promise.all([
        fetchEligibleReviews(),
        fetchMyReviews(page, 10),
      ]);
      setEligible(elig);
      setMine(myRes.data);
      setLastPage(myRes.last_page);
    } catch (e) {
      setErr(extractReviewError(e, "Không thể tải dữ liệu đánh giá của bạn."));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const submitNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEligible) return;
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      await createReview({
        order_item_id: activeEligible.id,
        product_id: activeEligible.product_id,
        rating,
        content: content.trim(),
        images: parseImageLines(imagesText),
      });
      setActiveEligible(null);
      setRating(5);
      setContent("");
      setImagesText("");
      setMsg("Đã gửi đánh giá thành công.");
      await loadAll();
    } catch (e) {
      setErr(extractReviewError(e, "Không thể gửi đánh giá."));
    } finally {
      setBusy(false);
    }
  };

  const saveEdit = async (reviewId: number) => {
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      await updateReview(reviewId, {
        rating: editRating,
        content: editContent.trim(),
      });
      setEditingId(null);
      setMsg(
        "Đã cập nhật đánh giá. Các chỉnh sửa nội dung/sao sẽ chờ Admin duyệt lại (đánh giá đang bị ẩn vẫn giữ trạng thái ẩn).",
      );
      await loadAll();
    } catch (e) {
      setErr(extractReviewError(e, "Không thể sửa đánh giá."));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (reviewId: number) => {
    if (!window.confirm("Xóa đánh giá này?")) return;
    setErr("");
    setMsg("");
    try {
      const res = await deleteReview(reviewId);
      setMsg(res);
      await loadAll();
    } catch (e) {
      setErr(extractReviewError(e, "Không thể xóa đánh giá."));
    }
  };

  return (
    <div className="container-page" style={{ padding: "28px 20px" }}>
      <div className="reviews-head">
        <div>
          <h1 style={{ margin: "0 0 6px", color: "#102a43" }}>
            Đánh giá của tôi
          </h1>
          <p style={{ margin: 0, color: "#52606d" }}>
            Quản lý các đánh giá bạn đã gửi và đánh giá sản phẩm từ những đơn đã
            hoàn thành.
          </p>
        </div>
        <Link to="/products" className="btn-outline">
          Tiếp tục mua sắm
        </Link>
      </div>

      {msg && <div className="reviews-feedback-ok">{msg}</div>}
      {err && <div className="reviews-feedback-err">{err}</div>}

      {loading ? (
        <p style={{ color: "#627d98", marginTop: 18 }}>Đang tải...</p>
      ) : (
        <>
          <section style={{ marginTop: 22 }}>
            <h2 style={{ fontSize: 19, color: "#102a43", marginBottom: 12 }}>
              Sản phẩm chờ đánh giá ({eligible.length})
            </h2>

            {eligible.length === 0 ? (
              <div className="reviews-notice">
                <span>
                  Bạn chưa có dòng sản phẩm nào từ đơn đã hoàn thành đang chờ
                  đánh giá.
                </span>
              </div>
            ) : (
              <div className="reviews-list">
                {eligible.map((item) => (
                  <div key={item.id} className="review-card">
                    <div className="review-card-top">
                      <div>
                        <div className="review-author">
                          {item.product?.slug ? (
                            <Link to={`/products/${item.product.slug}`}>
                              {item.product_name}
                            </Link>
                          ) : (
                            item.product_name
                          )}
                        </div>
                        <div className="review-date">
                          Đơn {item.order?.code || `#${item.order_id}`} · Đã hoàn
                          thành
                        </div>
                      </div>
                      <button
                        type="button"
                        className="reviews-btn-sm primary"
                        onClick={() => {
                          setActiveEligible(item);
                          setRating(5);
                          setContent("");
                          setImagesText("");
                        }}
                      >
                        Viết đánh giá
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeEligible && (
              <form
                className="reviews-composer"
                style={{ marginTop: 14 }}
                onSubmit={submitNew}
              >
                <h3>
                  Đánh giá: {activeEligible.product_name} (Đơn{" "}
                  {activeEligible.order?.code || `#${activeEligible.order_id}`})
                </h3>
                <div className="reviews-field">
                  <label>Số sao</label>
                  <div className="reviews-star-picker">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        className="reviews-star-btn"
                        onClick={() => setRating(n)}
                      >
                        <Star
                          size={22}
                          fill={n <= rating ? "#f59e0b" : "none"}
                          color={n <= rating ? "#f59e0b" : "#9fb3c8"}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <div className="reviews-field">
                  <label htmlFor="my-review-content">Nhận xét</label>
                  <textarea
                    id="my-review-content"
                    rows={3}
                    maxLength={2000}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Cảm nhận của bạn về sản phẩm..."
                  />
                </div>
                <div className="reviews-field">
                  <label htmlFor="my-review-images">
                    Ảnh (tối đa 5 đường dẫn, mỗi dòng 1 ảnh)
                  </label>
                  <textarea
                    id="my-review-images"
                    rows={2}
                    value={imagesText}
                    onChange={(e) => setImagesText(e.target.value)}
                  />
                </div>
                <div className="review-actions">
                  <button type="submit" className="btn-primary" disabled={busy}>
                    {busy ? "Đang gửi..." : "Gửi đánh giá"}
                  </button>
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={() => setActiveEligible(null)}
                  >
                    Đóng
                  </button>
                </div>
              </form>
            )}
          </section>

          <section style={{ marginTop: 28 }}>
            <h2 style={{ fontSize: 19, color: "#102a43", marginBottom: 12 }}>
              Lịch sử đánh giá đã gửi ({mine.length})
            </h2>

            {mine.length === 0 ? (
              <p style={{ color: "#627d98" }}>Bạn chưa gửi đánh giá nào.</p>
            ) : (
              <div className="reviews-list">
                {mine.map((rev) => {
                  const isEditing = editingId === rev.id;
                  const orderCode =
                    rev.order_item?.order?.code || rev.orderItem?.order?.code;

                  return (
                    <article key={rev.id} className="review-card">
                      <div className="review-card-top">
                        <div>
                          <div className="review-author">
                            {rev.product?.slug ? (
                              <Link to={`/products/${rev.product.slug}`}>
                                {rev.product.name}
                              </Link>
                            ) : (
                              `Sản phẩm #${rev.product_id}`
                            )}
                          </div>
                          <div className="review-date">
                            {orderCode ? `Đơn ${orderCode} · ` : ""}
                            {rev.rating} sao ·{" "}
                            {rev.created_at
                              ? new Date(rev.created_at).toLocaleDateString(
                                  "vi-VN",
                                )
                              : ""}
                          </div>
                        </div>
                        <span className={`review-status-pill ${rev.status}`}>
                          {STATUS_LABEL[rev.status]}
                        </span>
                      </div>

                      {isEditing ? (
                        <div style={{ marginTop: 10 }}>
                          <div className="reviews-star-picker" style={{ marginBottom: 8 }}>
                            {[1, 2, 3, 4, 5].map((n) => (
                              <button
                                key={n}
                                type="button"
                                className="reviews-star-btn"
                                onClick={() => setEditRating(n)}
                              >
                                <Star
                                  size={20}
                                  fill={n <= editRating ? "#f59e0b" : "none"}
                                  color={n <= editRating ? "#f59e0b" : "#9fb3c8"}
                                />
                              </button>
                            ))}
                          </div>
                          <div className="reviews-field">
                            <textarea
                              rows={3}
                              value={editContent}
                              onChange={(e) => setEditContent(e.target.value)}
                            />
                          </div>
                          <div className="review-actions">
                            <button
                              type="button"
                              className="reviews-btn-sm primary"
                              disabled={busy}
                              onClick={() => saveEdit(rev.id)}
                            >
                              Lưu
                            </button>
                            <button
                              type="button"
                              className="reviews-btn-sm"
                              onClick={() => setEditingId(null)}
                            >
                              Hủy
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          {rev.content && (
                            <p className="review-content">{rev.content}</p>
                          )}
                          <div className="review-actions">
                            <button
                              type="button"
                              className="reviews-btn-sm"
                              onClick={() => {
                                setEditingId(rev.id);
                                setEditRating(rev.rating);
                                setEditContent(rev.content || "");
                              }}
                            >
                              <Edit3 size={13} /> Sửa
                            </button>
                            <button
                              type="button"
                              className="reviews-btn-sm danger"
                              onClick={() => remove(rev.id)}
                            >
                              <Trash2 size={13} /> Xóa
                            </button>
                          </div>
                        </>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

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
          </section>
        </>
      )}
    </div>
  );
}
