import { Edit3, Star, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../../shared/auth/AuthProvider";
import "../reviews.css";
import {
  type EligibleReviewOrderItem,
  type RatingSummary,
  type ReviewItem,
  createReview,
  deleteReview,
  extractReviewError,
  fetchEligibleReviews,
  fetchProductReviews,
  parseImageLines,
  updateReview,
} from "../services/reviewsApi";

interface ProductReviewsSectionProps {
  productId: number;
  productSlug: string;
  initialSummary?: RatingSummary | null;
}

function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="reviews-stars-row" aria-label={`${value} trên 5 sao`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={size}
          fill={n <= Math.round(value) ? "#f59e0b" : "none"}
          color={n <= Math.round(value) ? "#f59e0b" : "#bcccdc"}
        />
      ))}
    </span>
  );
}

export function ProductReviewsSection({
  productId,
  productSlug,
  initialSummary,
}: ProductReviewsSectionProps) {
  const { user } = useAuth();
  const isAdmin = Boolean(user?.roles.includes("ADMIN"));

  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [summary, setSummary] = useState<RatingSummary>(
    initialSummary ?? {
      average: 0,
      count: 0,
      distribution: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 },
    },
  );
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [eligibleItems, setEligibleItems] = useState<EligibleReviewOrderItem[]>(
    [],
  );
  const [selectedOrderItemId, setSelectedOrderItemId] = useState<number | null>(
    null,
  );
  const [rating, setRating] = useState(5);
  const [content, setContent] = useState("");
  const [imagesText, setImagesText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [formErr, setFormErr] = useState("");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editRating, setEditRating] = useState(5);
  const [editContent, setEditContent] = useState("");
  const [editImagesText, setEditImagesText] = useState("");

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchProductReviews(productSlug || productId, page, 8);
      setReviews(res.data);
      setLastPage(res.last_page);
      if (res.summary) setSummary(res.summary);
    } catch (err) {
      setError(extractReviewError(err, "Không thể tải danh sách đánh giá."));
    } finally {
      setLoading(false);
    }
  }, [productId, productSlug, page]);

  const loadEligible = useCallback(async () => {
    if (!user) {
      setEligibleItems([]);
      setSelectedOrderItemId(null);
      return;
    }
    try {
      const all = await fetchEligibleReviews();
      const matching = all.filter((item) => item.product_id === productId);
      setEligibleItems(matching);
      setSelectedOrderItemId(matching[0]?.id ?? null);
    } catch {
      setEligibleItems([]);
      setSelectedOrderItemId(null);
    }
  }, [user, productId]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  useEffect(() => {
    loadEligible();
  }, [loadEligible]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrderItemId) return;
    setSubmitting(true);
    setFormErr("");
    setFeedback("");
    try {
      await createReview({
        order_item_id: selectedOrderItemId,
        product_id: productId,
        rating,
        content: content.trim(),
        images: parseImageLines(imagesText),
      });
      setContent("");
      setImagesText("");
      setRating(5);
      setFeedback("Cảm ơn bạn đã gửi đánh giá sản phẩm.");
      setPage(1);
      await Promise.all([loadReviews(), loadEligible()]);
    } catch (err) {
      setFormErr(extractReviewError(err, "Không thể gửi đánh giá."));
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (rev: ReviewItem) => {
    setEditingId(rev.id);
    setEditRating(rev.rating);
    setEditContent(rev.content || "");
    setEditImagesText((rev.images || []).join("\n"));
    setFormErr("");
    setFeedback("");
  };

  const handleUpdate = async (reviewId: number) => {
    setSubmitting(true);
    setFormErr("");
    setFeedback("");
    try {
      await updateReview(reviewId, {
        rating: editRating,
        content: editContent.trim(),
        images: parseImageLines(editImagesText),
      });
      setEditingId(null);
      setFeedback(
        "Đã cập nhật đánh giá. Đánh giá sau khi chỉnh sửa sẽ chuyển sang chờ Admin duyệt lại.",
      );
      await loadReviews();
    } catch (err) {
      setFormErr(extractReviewError(err, "Không thể cập nhật đánh giá."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (reviewId: number) => {
    if (!window.confirm("Bạn chắc chắn muốn xóa đánh giá này?")) return;
    setFormErr("");
    setFeedback("");
    try {
      const msg = await deleteReview(reviewId);
      setFeedback(msg);
      await Promise.all([loadReviews(), loadEligible()]);
    } catch (err) {
      setFormErr(extractReviewError(err, "Không thể xóa đánh giá."));
    }
  };

  return (
    <section
      className="reviews-section"
      id="product-reviews"
      aria-label="Đánh giá sản phẩm"
    >
      <div className="reviews-head">
        <h2>Đánh giá từ khách hàng đã mua</h2>
        {user && (
          <Link to="/my-reviews" className="btn-outline">
            Xem đánh giá của tôi
          </Link>
        )}
      </div>

      <div className="reviews-summary-grid">
        <div className="reviews-score-box">
          <div className="reviews-score-num">
            {summary.count > 0 ? summary.average.toFixed(1) : "0.0"}
          </div>
          <Stars value={summary.average} size={18} />
          <div className="reviews-count-caption">
            {summary.count} đánh giá đã duyệt
          </div>
        </div>

        <div className="reviews-bars">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = Number(summary.distribution?.[String(star)] || 0);
            const pct =
              summary.count > 0 ? Math.round((count / summary.count) * 100) : 0;
            return (
              <div key={star} className="reviews-bar-row">
                <span>{star} sao</span>
                <div className="reviews-bar-track">
                  <div
                    className="reviews-bar-fill"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span>{count}</span>
              </div>
            );
          })}
        </div>
      </div>

      {!user ? (
        <div className="reviews-notice">
          <span>
            Đăng nhập bằng tài khoản đã hoàn thành đơn mua sản phẩm này để gửi
            đánh giá.
          </span>
          <Link to="/login" className="btn-primary">
            Đăng nhập
          </Link>
        </div>
      ) : eligibleItems.length > 0 ? (
        <form className="reviews-composer" onSubmit={handleCreate}>
          <h3>Viết đánh giá sau mua</h3>

          {eligibleItems.length > 1 && (
            <div className="reviews-field">
              <label htmlFor="review-order-item">Chọn đơn hàng đã hoàn thành</label>
              <select
                id="review-order-item"
                value={selectedOrderItemId ?? ""}
                onChange={(e) => setSelectedOrderItemId(Number(e.target.value))}
              >
                {eligibleItems.map((it) => (
                  <option key={it.id} value={it.id}>
                    Đơn {it.order?.code || `#${it.order_id}`} — {it.product_name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="reviews-field">
            <label>Số sao</label>
            <div className="reviews-star-picker">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  className="reviews-star-btn"
                  aria-label={`Chọn ${n} sao`}
                  onClick={() => setRating(n)}
                >
                  <Star
                    size={22}
                    fill={n <= rating ? "#f59e0b" : "none"}
                    color={n <= rating ? "#f59e0b" : "#9fb3c8"}
                  />
                </button>
              ))}
              <span style={{ fontSize: 13, color: "#52606d", marginLeft: 6 }}>
                {rating} / 5 sao
              </span>
            </div>
          </div>

          <div className="reviews-field">
            <label htmlFor="review-content">Nhận xét của bạn</label>
            <textarea
              id="review-content"
              rows={3}
              maxLength={2000}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Chia sẻ trải nghiệm cầm vợt, độ bám sân, chất lượng giao hàng..."
            />
          </div>

          <div className="reviews-field">
            <label htmlFor="review-images">
              Đường dẫn ảnh đính kèm (tùy chọn, tối đa 5 ảnh, mỗi dòng 1 đường dẫn)
            </label>
            <textarea
              id="review-images"
              rows={2}
              value={imagesText}
              onChange={(e) => setImagesText(e.target.value)}
              placeholder="reviews/anh-1.jpg"
            />
          </div>

          <button
            type="submit"
            className="btn-primary"
            disabled={submitting || !selectedOrderItemId}
          >
            {submitting ? "Đang gửi..." : "Gửi đánh giá"}
          </button>
        </form>
      ) : (
        <div className="reviews-notice">
          <span>
            Chỉ khách hàng có đơn hàng đã hoàn thành cho sản phẩm này (và chưa
            đánh giá dòng đơn đó) mới có thể viết đánh giá mới.
          </span>
        </div>
      )}

      {feedback && <div className="reviews-feedback-ok">{feedback}</div>}
      {formErr && <div className="reviews-feedback-err">{formErr}</div>}

      {loading ? (
        <p style={{ color: "#627d98" }}>Đang tải đánh giá...</p>
      ) : error ? (
        <div className="reviews-feedback-err">
          {error}{" "}
          <button
            type="button"
            className="reviews-btn-sm"
            onClick={loadReviews}
            style={{ marginLeft: 8 }}
          >
            Thử lại
          </button>
        </div>
      ) : reviews.length === 0 ? (
        <p style={{ color: "#627d98" }}>
          Chưa có đánh giá nào được hiển thị cho sản phẩm này.
        </p>
      ) : (
        <div className="reviews-list">
          {reviews.map((rev) => {
            const isOwner = Boolean(user && user.id === rev.user_id);
            const canDelete = isOwner || isAdmin;
            const isEditing = editingId === rev.id;

            return (
              <article key={rev.id} className="review-card">
                <div className="review-card-top">
                  <div>
                    <div className="review-author">
                      {rev.user?.name || `Người dùng #${rev.user_id}`}
                    </div>
                    <Stars value={rev.rating} size={15} />
                  </div>
                  <span className="review-date">
                    {rev.created_at
                      ? new Date(rev.created_at).toLocaleDateString("vi-VN")
                      : ""}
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
                            size={19}
                            fill={n <= editRating ? "#f59e0b" : "none"}
                            color={n <= editRating ? "#f59e0b" : "#9fb3c8"}
                          />
                        </button>
                      ))}
                    </div>
                    <div className="reviews-field">
                      <textarea
                        rows={3}
                        maxLength={2000}
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                      />
                    </div>
                    <div className="reviews-field">
                      <textarea
                        rows={2}
                        value={editImagesText}
                        onChange={(e) => setEditImagesText(e.target.value)}
                        placeholder="Đường dẫn ảnh (tối đa 5, mỗi dòng 1 ảnh)"
                      />
                    </div>
                    <div className="review-actions">
                      <button
                        type="button"
                        className="reviews-btn-sm primary"
                        disabled={submitting}
                        onClick={() => handleUpdate(rev.id)}
                      >
                        Lưu chỉnh sửa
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
                    {rev.images && rev.images.length > 0 && (
                      <div className="review-images">
                        {rev.images.map((img, idx) => (
                          <span key={idx} className="review-image-tag">
                            {img}
                          </span>
                        ))}
                      </div>
                    )}
                    {(isOwner || canDelete) && (
                      <div className="review-actions">
                        {isOwner && (
                          <button
                            type="button"
                            className="reviews-btn-sm"
                            onClick={() => startEdit(rev)}
                          >
                            <Edit3 size={13} /> Sửa
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            className="reviews-btn-sm danger"
                            onClick={() => handleDelete(rev.id)}
                          >
                            <Trash2 size={13} /> Xóa
                          </button>
                        )}
                      </div>
                    )}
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
          <span style={{ fontSize: 13.5, color: "#486581" }}>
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
  );
}
