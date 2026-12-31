import {
  Camera,
  CheckCircle2,
  Edit3,
  ImagePlus,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";
import { isPreviewableMedia, isSupportedReviewMedia, isVideoMedia } from "../../../shared/media";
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
  reviewUpdateNotice,
  updateReview,
  uploadReviewImage,
} from "../services/reviewsApi";

interface ProductReviewsSectionProps {
  productId: number;
  productSlug: string;
  initialSummary?: RatingSummary | null;
}

const RATING_TEXT: Record<number, string> = {
  5: "Tuyệt vời",
  4: "Hài lòng",
  3: "Bình thường",
  2: "Không hài lòng",
  1: "Tệ",
};

function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="reviews-stars-row" aria-label={`${value} trên 5 sao`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={size}
          fill={n <= Math.round(value) ? "#f59e0b" : "none"}
          color={n <= Math.round(value) ? "#f59e0b" : "#cbd5e1"}
        />
      ))}
    </span>
  );
}

function initialsOf(name?: string | null): string {
  const parts = String(name || "KH")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "KH";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function ReviewImageUploader({
  images,
  onChange,
  disabled,
  onError,
}: {
  images: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
  onError: (msg: string) => void;
}) {
  const inputId = useId();
  const [uploading, setUploading] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlDraft, setUrlDraft] = useState("");

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const remaining = Math.max(0, 5 - images.length);
    if (remaining === 0) {
      onError("Bạn chỉ có thể đính kèm tối đa 5 ảnh/video cho mỗi đánh giá.");
      return;
    }
    const chosen = Array.from(fileList).slice(0, remaining);
    setUploading(true);
    onError("");
    const uploaded: string[] = [];
    try {
      for (const file of chosen) {
        if (!isSupportedReviewMedia(file)) {
          onError(`Tệp "${file.name}" không thuộc định dạng ảnh/video được hỗ trợ.`);
          continue;
        }
        if (file.size > 10 * 1024 * 1024) {
          onError(`Ảnh/video "${file.name}" vượt quá giới hạn 10MB.`);
          continue;
        }
        const path = await uploadReviewImage(file);
        if (path) uploaded.push(path);
      }
      if (uploaded.length > 0) {
        onChange([...images, ...uploaded].slice(0, 5));
      }
    } catch (err) {
      onError(extractReviewError(err, "Không thể tải ảnh/video đánh giá lên máy chủ."));
    } finally {
      setUploading(false);
    }
  };

  const addUrls = () => {
    const parsed = parseImageLines(urlDraft);
    if (parsed.length === 0) return;
    onChange(Array.from(new Set([...images, ...parsed])).slice(0, 5));
    setUrlDraft("");
    setShowUrlInput(false);
  };

  return (
    <div className="reviews-upload-block">
      <div className="reviews-upload-grid">
        {images.map((src, idx) => (
          <div key={`${src}-${idx}`} className="reviews-upload-thumb">
            {isPreviewableMedia(src) ? (
              isVideoMedia(src) ? (
                <video src={src} muted playsInline preload="metadata" aria-label={`Video đính kèm ${idx + 1}`} />
              ) : (
                <img src={src} alt={`Ảnh đính kèm ${idx + 1}`} />
              )
            ) : (
              <span className="reviews-upload-fallback">{src}</span>
            )}
            <button
              type="button"
              className="reviews-upload-remove"
              aria-label={`Xóa tệp đính kèm ${idx + 1}`}
              disabled={disabled || uploading}
              onClick={() => onChange(images.filter((_, i) => i !== idx))}
            >
              <X size={13} />
            </button>
          </div>
        ))}

        {images.length < 5 && (
          <label
            htmlFor={inputId}
            className={`reviews-upload-trigger${uploading ? " is-busy" : ""}`}
          >
            <Camera size={20} />
            <span>{uploading ? "Đang tải..." : `Thêm ảnh/video (${images.length}/5)`}</span>
            <input
              id={inputId}
              type="file"
              accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime,.mov"
              multiple
              disabled={disabled || uploading}
              onChange={(e) => {
                void handleFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        )}
      </div>

      <div className="reviews-upload-helper">
        <span>Hỗ trợ JPG, PNG, WebP, MP4, WebM, MOV (tối đa 10MB/tệp, tối đa 5 tệp).</span>
        <button
          type="button"
          className="reviews-link-btn"
          onClick={() => setShowUrlInput((s) => !s)}
        >
          {showUrlInput ? "Ẩn nhập link" : "Hoặc dán link ảnh/video"}
        </button>
      </div>

      {showUrlInput && (
        <div className="reviews-url-row">
          <input
            type="text"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
              placeholder="https://... hoặc /storage/reviews/... (ảnh/video)"
          />
          <button
            type="button"
            className="reviews-btn-sm primary"
            onClick={addUrls}
            disabled={!urlDraft.trim()}
          >
            <ImagePlus size={14} /> Thêm
          </button>
        </div>
      )}
    </div>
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
      with_images_count: 0,
      distribution: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 },
    },
  );
  const [filterRating, setFilterRating] = useState<number | null>(null);
  const [onlyWithImages, setOnlyWithImages] = useState(false);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  const [eligibleItems, setEligibleItems] = useState<EligibleReviewOrderItem[]>(
    [],
  );
  const [eligibleError, setEligibleError] = useState("");
  const [selectedOrderItemId, setSelectedOrderItemId] = useState<number | null>(
    null,
  );
  const [rating, setRating] = useState(5);
  const [content, setContent] = useState("");
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [formErr, setFormErr] = useState("");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editRating, setEditRating] = useState(5);
  const [editContent, setEditContent] = useState("");
  const [editImages, setEditImages] = useState<string[]>([]);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchProductReviews(productSlug || productId, page, 8, {
        rating: filterRating ?? undefined,
        has_images: onlyWithImages || undefined,
      });
      setReviews(res.data);
      setLastPage(res.last_page);
      if (res.summary) setSummary(res.summary);
    } catch (err) {
      setError(extractReviewError(err, "Không thể tải danh sách đánh giá."));
    } finally {
      setLoading(false);
    }
  }, [productId, productSlug, page, filterRating, onlyWithImages]);

  const loadEligible = useCallback(async () => {
    if (!user) {
      setEligibleItems([]);
      setEligibleError("");
      setSelectedOrderItemId(null);
      return;
    }
    setEligibleError("");
    try {
      const all = await fetchEligibleReviews();
      const matching = all.filter((item) => item.product_id === productId);
      setEligibleItems(matching);
      setSelectedOrderItemId(matching[0]?.id ?? null);
    } catch (err) {
      setEligibleItems([]);
      setSelectedOrderItemId(null);
      setEligibleError(
        extractReviewError(err, "Không thể kiểm tra đơn hàng đủ điều kiện đánh giá."),
      );
    }
  }, [user, productId]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  useEffect(() => {
    loadEligible();
  }, [loadEligible]);

  useEffect(() => {
    if (!lightboxSrc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxSrc(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [lightboxSrc]);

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
        images: uploadedImages,
      });
      setContent("");
      setUploadedImages([]);
      setRating(5);
      setFeedback("Cảm ơn bạn đã gửi đánh giá sản phẩm.");
      setFilterRating(null);
      setOnlyWithImages(false);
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
    setEditImages(Array.isArray(rev.images) ? rev.images : []);
    setFormErr("");
    setFeedback("");
  };

  const handleUpdate = async (reviewId: number) => {
    setSubmitting(true);
    setFormErr("");
    setFeedback("");
    try {
      const updated = await updateReview(reviewId, {
        rating: editRating,
        content: editContent.trim(),
        images: editImages,
      });
      setEditingId(null);
      setFeedback(reviewUpdateNotice(updated.status));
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

  const withImagesCount = Number(summary.with_images_count ?? 0);

  return (
    <section
      className="reviews-section"
      id="product-reviews"
      aria-label="Đánh giá sản phẩm"
    >
      <div className="reviews-head">
        <h2>Đánh giá sản phẩm</h2>
        {user && (
          <Link to="/my-reviews" className="btn-outline">
            Đánh giá của tôi
          </Link>
        )}
      </div>

      <div className="reviews-overview">
        <div className="reviews-score-panel">
          <div className="reviews-score-line">
            <span className="reviews-score-num">
              {summary.count > 0 ? summary.average.toFixed(1) : "0.0"}
            </span>
            <span className="reviews-score-denom">/ 5</span>
          </div>
          <Stars value={summary.average} size={19} />
          <div className="reviews-count-caption">
            {summary.count} đánh giá đã duyệt
          </div>
        </div>

        <div className="reviews-overview-right">
          <div className="reviews-filter-bar" role="group" aria-label="Lọc đánh giá">
            <button
              type="button"
              className={`reviews-filter-chip${
                filterRating === null && !onlyWithImages ? " is-active" : ""
              }`}
              onClick={() => {
                setFilterRating(null);
                setOnlyWithImages(false);
                setPage(1);
              }}
            >
              Tất cả ({summary.count})
            </button>
            {[5, 4, 3, 2, 1].map((star) => {
              const count = Number(summary.distribution?.[String(star)] || 0);
              return (
                <button
                  key={star}
                  type="button"
                  className={`reviews-filter-chip${
                    filterRating === star && !onlyWithImages ? " is-active" : ""
                  }`}
                  onClick={() => {
                    setFilterRating(star);
                    setOnlyWithImages(false);
                    setPage(1);
                  }}
                >
                  {star} Sao ({count})
                </button>
              );
            })}
            <button
              type="button"
              className={`reviews-filter-chip${onlyWithImages ? " is-active" : ""}`}
              onClick={() => {
                setOnlyWithImages((v) => !v);
                setFilterRating(null);
                setPage(1);
              }}
            >
              Có ảnh/video ({withImagesCount})
            </button>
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
      </div>

      {!user ? (
        <div className="reviews-notice">
          <span>
            Đăng nhập bằng tài khoản đã hoàn thành đơn mua sản phẩm này để gửi
            đánh giá kèm hình ảnh thực tế.
          </span>
          <Link to="/login" className="btn-primary">
            Đăng nhập
          </Link>
        </div>
      ) : eligibleItems.length > 0 ? (
        <form className="reviews-composer" onSubmit={handleCreate}>
          <h3>Viết đánh giá của bạn</h3>

          {eligibleItems.length > 1 && (
            <div className="reviews-field">
              <label htmlFor="review-order-item">Đơn hàng đã hoàn thành</label>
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
            <label>Chất lượng sản phẩm</label>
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
                    size={24}
                    fill={n <= rating ? "#f59e0b" : "none"}
                    color={n <= rating ? "#f59e0b" : "#9fb3c8"}
                  />
                </button>
              ))}
              <span className="reviews-rating-label">
                {rating}/5 · {RATING_TEXT[rating]}
              </span>
            </div>
          </div>

          <div className="reviews-field">
            <label htmlFor="review-content">Cảm nhận thực tế</label>
            <textarea
              id="review-content"
              rows={3}
              maxLength={2000}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Cảm giác cầm vợt, độ đầm tay, bám sân hay đóng gói giao hàng như thế nào?"
            />
          </div>

          <div className="reviews-field">
            <label>Ảnh/video thực tế (tùy chọn)</label>
            <ReviewImageUploader
              images={uploadedImages}
              onChange={setUploadedImages}
              disabled={submitting}
              onError={setFormErr}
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
      ) : eligibleError ? (
        <div className="reviews-feedback-err">
          {eligibleError}{" "}
          <button
            type="button"
            className="reviews-btn-sm"
            onClick={loadEligible}
            style={{ marginLeft: 8 }}
          >
            Thử lại
          </button>
        </div>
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
        <p className="reviews-muted">Đang tải đánh giá...</p>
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
        <div className="reviews-empty">
          {filterRating || onlyWithImages
            ? "Chưa có đánh giá nào khớp bộ lọc này."
            : "Chưa có đánh giá nào cho sản phẩm này."}
        </div>
      ) : (
        <div className="reviews-list">
          {reviews.map((rev) => {
            const isOwner = Boolean(user && user.id === rev.user_id);
            const canDelete = isOwner || isAdmin;
            const isEditing = editingId === rev.id;

            return (
              <article key={rev.id} className="review-item">
                <div className="review-avatar" aria-hidden="true">
                  {initialsOf(rev.user?.name)}
                </div>

                <div className="review-item-body">
                  <div className="review-card-top">
                    <div className="review-author-block">
                      <div className="review-author-line">
                        <span className="review-author">
                          {rev.user?.name || `Người dùng #${rev.user_id}`}
                        </span>
                        <span className="review-verified-badge">
                          <CheckCircle2 size={13} /> Đã mua hàng
                        </span>
                      </div>
                      <div className="review-meta-line">
                        <Stars value={rev.rating} size={14} />
                        <span className="review-sentiment">
                          {RATING_TEXT[rev.rating] || ""}
                        </span>
                        {rev.created_at && (
                          <span className="review-date">
                            · {new Date(rev.created_at).toLocaleDateString("vi-VN")}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="review-edit-box">
                      <div className="reviews-star-picker">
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
                        <span className="reviews-rating-label">
                          {editRating}/5 · {RATING_TEXT[editRating]}
                        </span>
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
                        <ReviewImageUploader
                          images={editImages}
                          onChange={setEditImages}
                          disabled={submitting}
                          onError={setFormErr}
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
                          {rev.images.map((img, idx) =>
                            isPreviewableMedia(img) ? (
                              <button
                                key={idx}
                                type="button"
                                className="review-img-btn"
                                aria-label={`${isVideoMedia(img) ? "Phát video" : "Phóng to ảnh"} đánh giá ${idx + 1}`}
                                onClick={() => setLightboxSrc(img)}
                              >
                                {isVideoMedia(img) ? (
                                  <>
                                    <video src={img} muted playsInline preload="metadata" aria-label={`Video đánh giá ${idx + 1}`} />
                                    <span className="review-media-badge">▶ Video</span>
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
                </div>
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
          <span className="reviews-page-info">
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
