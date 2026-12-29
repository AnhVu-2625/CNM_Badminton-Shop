import { Camera, Edit3, Star, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";
import { isPreviewableMedia, isSupportedReviewMedia, isVideoMedia } from "../../../shared/media";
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
  reviewUpdateNotice,
  updateReview,
  uploadReviewImage,
} from "../services/reviewsApi";

const STATUS_LABEL: Record<ReviewStatus, string> = {
  approved: "Đang hiển thị",
  pending: "Chờ duyệt lại",
  hidden: "Đã ẩn bởi Admin",
};

const RATING_TEXT: Record<number, string> = {
  5: "Tuyệt vời",
  4: "Hài lòng",
  3: "Bình thường",
  2: "Không hài lòng",
  1: "Tệ",
};

function MyReviewImagePicker({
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

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const remaining = Math.max(0, 5 - images.length);
    if (remaining === 0) {
      onError("Tối đa 5 ảnh/video cho mỗi đánh giá.");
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
          onError(`Ảnh/video "${file.name}" vượt quá 10MB.`);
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

  return (
    <div className="reviews-upload-block">
      <div className="reviews-upload-grid">
        {images.map((src, idx) => (
          <div key={`${src}-${idx}`} className="reviews-upload-thumb">
            {isPreviewableMedia(src) ? (
              isVideoMedia(src) ? (
                <video src={src} muted playsInline preload="metadata" aria-label={`Video đánh giá ${idx + 1}`} />
              ) : (
                <img src={src} alt={`Ảnh đánh giá ${idx + 1}`} />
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
        <span>Chọn ảnh/video từ máy (JPG, PNG, WebP, MP4, WebM, MOV ≤ 10MB, tối đa 5 tệp).</span>
      </div>
    </div>
  );
}

export function MyReviewsPage() {
  const [eligible, setEligible] = useState<EligibleReviewOrderItem[]>([]);
  const [mine, setMine] = useState<ReviewItem[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  const [activeEligible, setActiveEligible] =
    useState<EligibleReviewOrderItem | null>(null);
  const [rating, setRating] = useState(5);
  const [content, setContent] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editRating, setEditRating] = useState(5);
  const [editContent, setEditContent] = useState("");
  const [editImages, setEditImages] = useState<string[]>([]);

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

  useEffect(() => {
    if (!lightboxSrc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxSrc(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [lightboxSrc]);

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
        images,
      });
      setActiveEligible(null);
      setRating(5);
      setContent("");
      setImages([]);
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
      const updated = await updateReview(reviewId, {
        rating: editRating,
        content: editContent.trim(),
        images: editImages,
      });
      setEditingId(null);
      setMsg(reviewUpdateNotice(updated.status));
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
    <div className="container-page reviews-page-shell">
      <div className="reviews-head">
        <div>
          <h1 className="reviews-page-title">Đánh giá của tôi</h1>
          <p className="reviews-muted" style={{ margin: 0 }}>
            Đánh giá sản phẩm đã mua kèm ảnh/video; nội dung sẽ hiển thị ngay sau khi gửi.
          </p>
        </div>
        <Link to="/products" className="btn-outline">
          Tiếp tục mua sắm
        </Link>
      </div>

      {msg && <div className="reviews-feedback-ok">{msg}</div>}
      {err && <div className="reviews-feedback-err">{err}</div>}

      {loading ? (
        <p className="reviews-muted" style={{ marginTop: 18 }}>
          Đang tải...
        </p>
      ) : (
        <>
          <section style={{ marginTop: 22 }}>
            <h2 className="reviews-subhead">
              Sản phẩm chờ đánh giá ({eligible.length})
            </h2>

            {eligible.length === 0 ? (
              <div className="reviews-notice">
                <span>
                  Bạn chưa có sản phẩm nào từ đơn đã hoàn thành đang chờ đánh giá.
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
                          Đơn {item.order?.code || `#${item.order_id}`} · Đã hoàn thành
                        </div>
                      </div>
                      <button
                        type="button"
                        className="reviews-btn-sm primary"
                        onClick={() => {
                          setActiveEligible(item);
                          setRating(5);
                          setContent("");
                          setImages([]);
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
                  <label>Chất lượng sản phẩm</label>
                  <div className="reviews-star-picker">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        className="reviews-star-btn"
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
                  <label>Ảnh thực tế (tùy chọn)</label>
                  <MyReviewImagePicker
                    images={images}
                    onChange={setImages}
                    disabled={busy}
                    onError={setErr}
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
            <h2 className="reviews-subhead">
              Lịch sử đánh giá đã gửi ({mine.length})
            </h2>

            {mine.length === 0 ? (
              <p className="reviews-muted">Bạn chưa gửi đánh giá nào.</p>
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
                            {rev.rating} sao ({RATING_TEXT[rev.rating]}) ·{" "}
                            {rev.created_at
                              ? new Date(rev.created_at).toLocaleDateString("vi-VN")
                              : ""}
                          </div>
                        </div>
                        <span className={`review-status-pill ${rev.status}`}>
                          {STATUS_LABEL[rev.status]}
                        </span>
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
                              value={editContent}
                              onChange={(e) => setEditContent(e.target.value)}
                            />
                          </div>
                          <div className="reviews-field">
                            <MyReviewImagePicker
                              images={editImages}
                              onChange={setEditImages}
                              disabled={busy}
                              onError={setErr}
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
                          <div className="review-actions">
                            <button
                              type="button"
                              className="reviews-btn-sm"
                              onClick={() => {
                                setEditingId(rev.id);
                                setEditRating(rev.rating);
                                setEditContent(rev.content || "");
                                setEditImages(
                                  Array.isArray(rev.images) ? rev.images : [],
                                );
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
          </section>
        </>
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
    </div>
  );
}
