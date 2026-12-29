import { demoProducts } from "../../catalog/demo/catalog";
import { demoSession } from "../../authentication/demo/session";
import type { DemoHandler } from "../../../shared/api/demoTypes";
import type { ReviewItem, ReviewStatus } from "../services/reviewsApi";

const STORAGE_KEY = "badminton-demo-reviews-v1";
const CUSTOMER_ID = 4;
const DEMO_ELIGIBLE_ITEM_ID = 2001;

function seedReviews(): ReviewItem[] {
  return [
    {
      id: 1,
      user_id: CUSTOMER_ID,
      product_id: 1,
      order_item_id: 1001,
      rating: 5,
      content: "Vợt đánh đầm tay, giao hàng đúng hẹn và đóng gói cẩn thận.",
      images: [],
      status: "approved",
      created_at: "2026-12-18T10:00:00Z",
      user: { id: CUSTOMER_ID, name: "Nguyễn Minh Anh", avatar: null },
      product: {
        id: 1,
        name: "Yonex Astrox 100ZZ",
        slug: "yonex-astrox-100zz",
      },
    },
  ];
}

let memoryReviews = seedReviews();

function readReviews(): ReviewItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return memoryReviews;
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      memoryReviews = parsed as ReviewItem[];
      return memoryReviews;
    }
  } catch {
    // Storage may be unavailable in a restricted browser; keep the in-memory demo state.
  }
  return memoryReviews;
}

function writeReviews(reviews: ReviewItem[]): void {
  memoryReviews = reviews;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reviews));
  } catch {
    // Keep the change for the current page session if storage is unavailable.
  }
}

function paginate<T>(items: T[], page: number, perPage: number) {
  const safePage = Math.max(1, page || 1);
  const safePerPage = Math.min(50, Math.max(1, perPage || 10));
  return {
    current_page: safePage,
    data: items.slice((safePage - 1) * safePerPage, safePage * safePerPage),
    total: items.length,
    per_page: safePerPage,
    last_page: Math.max(1, Math.ceil(items.length / safePerPage)),
  };
}

function productFor(id: number) {
  const product = demoProducts.find((item) => item.id === id);
  return product
    ? {
        id: product.id,
        name: product.name,
        slug: product.slug,
        thumbnail: product.thumbnail || null,
      }
    : null;
}

function withRelations(review: ReviewItem): ReviewItem {
  const product = productFor(review.product_id);
  const orderId = review.order_item_id === DEMO_ELIGIBLE_ITEM_ID ? 1002 : 1001;
  const user = review.user || {
    id: review.user_id,
    name: review.user_id === CUSTOMER_ID ? "Nguyễn Minh Anh" : "Khách Demo",
    avatar: null,
  };
  return {
    ...review,
    user,
    product: product || review.product || null,
    order_item: review.order_item || {
      id: review.order_item_id,
      order_id: orderId,
      order: {
        id: orderId,
        code: orderId === 1002 ? "ORD-DEMO-0002" : "ORD-DEMO-0001",
        status: "completed",
        user_id: review.user_id,
      },
    },
  };
}

function summary(reviews: ReviewItem[]) {
  const distribution: Record<string, number> = {
    "1": 0,
    "2": 0,
    "3": 0,
    "4": 0,
    "5": 0,
  };
  for (const review of reviews) {
    distribution[String(review.rating)] += 1;
  }
  const count = reviews.length;
  const average = count
    ? reviews.reduce((sum, review) => sum + review.rating, 0) / count
    : 0;
  const withImagesCount = reviews.filter(
    (review) => Array.isArray(review.images) && review.images.length > 0,
  ).length;
  return {
    average: Math.round(average * 100) / 100,
    count,
    with_images_count: withImagesCount,
    distribution,
  };
}

function validStatus(status: unknown): status is ReviewStatus {
  return status === "pending" || status === "approved" || status === "hidden";
}

export const handler: DemoHandler = async ({
  method,
  path,
  params,
  body,
  response,
  fail,
}) => {
  const currentUser = demoSession()?.user ?? null;
  const isAdmin = Boolean(currentUser?.roles.includes("ADMIN"));
  const requireUser = (): NonNullable<ReturnType<typeof demoSession>>["user"] => {
    if (!currentUser) return fail("Vui lòng đăng nhập để tiếp tục.", 401);
    return currentUser;
  };
  const requireAdmin = () => {
    const user = requireUser();
    if (!user.roles.includes("ADMIN")) {
      return fail("Chỉ quản trị viên mới có quyền kiểm duyệt đánh giá.", 403);
    }
    return user;
  };
  const m = method.toLowerCase();
  let reviews = readReviews();

  const publicMatch = path.match(/^\/products\/([^/]+)\/reviews$/);
  if (m === "get" && publicMatch) {
    const productKey = decodeURIComponent(publicMatch[1]);
    const product = demoProducts.find(
      (item) => item.slug === productKey || String(item.id) === productKey,
    );
    const approved = product
      ? reviews
          .filter(
            (review) =>
              review.product_id === product.id && review.status === "approved",
          )
          .map(withRelations)
      : [];
    const ratingFilter = Number(params.get("rating"));
    const hasImages =
      params.get("has_images") === "1" || params.get("has_images") === "true";
    const filtered = approved.filter((review) => {
      if (ratingFilter >= 1 && ratingFilter <= 5 && review.rating !== ratingFilter) {
        return false;
      }
      if (hasImages && (!Array.isArray(review.images) || review.images.length === 0)) {
        return false;
      }
      return true;
    });
    return response({
      ...paginate(filtered, Number(params.get("page")), Number(params.get("per_page"))),
      summary: summary(approved),
    });
  }

  if (m === "post" && path === "/reviews/images") {
    requireUser();
    const form = body instanceof FormData ? body : null;
    const file = form?.get("image");
    const name =
      file && typeof file === "object" && "name" in file
        ? String((file as File).name)
        : `demo-${Date.now()}.jpg`;
    const mimeType =
      file && typeof file === "object" && "type" in file
        ? String((file as File).type).toLowerCase()
        : "";
    const kind =
      mimeType.startsWith("video/") || /\.(?:mp4|webm|mov)$/i.test(name)
        ? "video"
        : "image";
    let previewPath = `/storage/reviews/${encodeURIComponent(name)}`;
    if (
      typeof FileReader !== "undefined" &&
      file instanceof Blob &&
      file.size > 0 &&
      file.size <= 350 * 1024
    ) {
      previewPath = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () =>
          resolve(typeof reader.result === "string" ? reader.result : previewPath);
        reader.onerror = () => resolve(previewPath);
        reader.readAsDataURL(file);
      });
    } else if (typeof URL !== "undefined" && file instanceof Blob) {
      previewPath = URL.createObjectURL(file);
    }
    return response(
      {
        data: { path: previewPath, kind },
        message: kind === "video"
          ? "Tải video đánh giá thành công."
          : "Tải ảnh đánh giá thành công.",
      },
      201,
    );
  }

  if (m === "get" && path === "/reviews/eligible") {
    const user = requireUser();
    if (!user.roles.includes("CUSTOMER")) return response({ data: [] });
    const alreadyReviewed = reviews.some(
      (review) =>
        review.user_id === user.id &&
        review.order_item_id === DEMO_ELIGIBLE_ITEM_ID,
    );
    const product = productFor(2);
    return response({
      data:
        user.id === CUSTOMER_ID && !alreadyReviewed && product
          ? [
              {
                id: DEMO_ELIGIBLE_ITEM_ID,
                order_id: 1002,
                product_id: product.id,
                product_name: product.name,
                order: {
                  id: 1002,
                  code: "ORD-DEMO-0002",
                  status: "completed",
                  user_id: user.id,
                },
                product,
              },
            ]
          : [],
    });
  }

  if (m === "get" && path === "/reviews/mine") {
    const user = requireUser();
    const mine = reviews
      .filter((review) => review.user_id === user.id)
      .sort((a, b) => b.id - a.id)
      .map(withRelations);
    return response(paginate(mine, Number(params.get("page")), Number(params.get("per_page"))));
  }

  if (m === "get" && path === "/admin/reviews") {
    requireAdmin();
    const status = params.get("status");
    const rating = Number(params.get("rating"));
    const productId = Number(params.get("product_id"));
    const q = (params.get("q") || "").trim().toLocaleLowerCase("vi");
    const filtered = reviews
      .filter((review) => !status || review.status === status)
      .filter((review) => !rating || review.rating === rating)
      .filter((review) => !productId || review.product_id === productId)
      .filter((review) => {
        if (!q) return true;
        const product = productFor(review.product_id);
        return `${review.content || ""} ${product?.name || ""} ${review.user?.name || ""}`
          .toLocaleLowerCase("vi")
          .includes(q);
      })
      .sort((a, b) => b.id - a.id)
      .map(withRelations);
    return response(paginate(filtered, Number(params.get("page")), Number(params.get("per_page")) || 15));
  }

  if (m === "post" && path === "/reviews") {
    const user = requireUser();
    if (!user.roles.includes("CUSTOMER")) {
      return fail("Chỉ khách hàng mới có thể gửi đánh giá.", 403);
    }
    const orderItemId = Number(body.order_item_id);
    const productId = Number(body.product_id);
    const eligibleProduct = productFor(2);
    if (
      user.id !== CUSTOMER_ID ||
      orderItemId !== DEMO_ELIGIBLE_ITEM_ID ||
      productId !== eligibleProduct?.id ||
      reviews.some(
        (review) =>
          review.user_id === user.id && review.order_item_id === orderItemId,
      )
    ) {
      return fail("Chỉ có thể đánh giá sản phẩm trong đơn đã hoàn thành của bạn.", 422);
    }
    const rating = Number(body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return fail("Số sao phải từ 1 đến 5.", 422);
    }
    if (body.content !== undefined && body.content !== null && typeof body.content !== "string") {
      return fail("Nội dung đánh giá không hợp lệ.", 422);
    }
    if (typeof body.content === "string" && body.content.length > 2000) {
      return fail("Nội dung đánh giá tối đa 2000 ký tự.", 422);
    }
    if (body.images !== undefined && body.images !== null && !Array.isArray(body.images)) {
      return fail("Danh sách ảnh đánh giá không hợp lệ.", 422);
    }
    const images = Array.isArray(body.images) ? body.images : [];
    if (images.length > 5 || images.some((item) => typeof item !== "string" || item.length > 500)) {
      return fail("Danh sách ảnh phải có tối đa 5 đường dẫn hợp lệ.", 422);
    }
    const created: ReviewItem = {
      id: Math.max(0, ...reviews.map((review) => review.id)) + 1,
      user_id: user.id,
      product_id: productId,
      order_item_id: orderItemId,
      rating,
      content: typeof body.content === "string" ? body.content.trim() : null,
      images,
      status: "approved",
      created_at: new Date().toISOString(),
      user: { id: user.id, name: user.name, avatar: user.avatar || null },
      product: eligibleProduct,
    };
    writeReviews([...reviews, created]);
    return response({ data: withRelations(created), message: "Gửi đánh giá thành công." }, 201);
  }

  const statusMatch = path.match(/^\/admin\/reviews\/(\d+)\/status$/);
  if (m === "patch" && statusMatch) {
    requireAdmin();
    if (!validStatus(body.status)) return fail("Trạng thái đánh giá không hợp lệ.", 422);
    const id = Number(statusMatch[1]);
    const index = reviews.findIndex((review) => review.id === id);
    if (index < 0) return fail("Không tìm thấy đánh giá.", 404);
    reviews[index] = { ...reviews[index], status: body.status };
    writeReviews(reviews);
    return response({
      data: withRelations(reviews[index]),
      message: "Cập nhật trạng thái kiểm duyệt thành công (demo).",
    });
  }

  const reviewMatch = path.match(/^\/reviews\/(\d+)$/);
  if (reviewMatch && (m === "put" || m === "patch")) {
    const user = requireUser();
    const id = Number(reviewMatch[1]);
    const index = reviews.findIndex((review) => review.id === id);
    if (index < 0) return fail("Không tìm thấy đánh giá.", 404);
    if (reviews[index].user_id !== user.id) {
        return fail("Bạn chỉ được sửa đánh giá của chính mình.", 403);
    }
    if (body.rating !== undefined) {
      const rating = Number(body.rating);
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        return fail("Số sao phải từ 1 đến 5.", 422);
      }
    }
    if (body.content !== undefined && body.content !== null && typeof body.content !== "string") {
      return fail("Nội dung đánh giá không hợp lệ.", 422);
    }
    if (typeof body.content === "string" && body.content.length > 2000) {
      return fail("Nội dung đánh giá tối đa 2000 ký tự.", 422);
    }
    if (body.images !== undefined && body.images !== null && !Array.isArray(body.images)) {
      return fail("Danh sách ảnh đánh giá không hợp lệ.", 422);
    }
    const nextImages = body.images === undefined
      ? reviews[index].images || []
      : Array.isArray(body.images)
        ? body.images
        : [];
    if (nextImages.length > 5 || nextImages.some((item) => typeof item !== "string" || item.length > 500)) {
      return fail("Danh sách ảnh phải có tối đa 5 đường dẫn hợp lệ.", 422);
    }
    const changed =
      (body.rating !== undefined && Number(body.rating) !== reviews[index].rating) ||
      (body.content !== undefined &&
        (body.content === null ? null : body.content.trim()) !==
          (reviews[index].content ?? null)) ||
      (body.images !== undefined && JSON.stringify(nextImages) !== JSON.stringify(reviews[index].images || []));
    const previous = reviews[index];
    reviews[index] = {
      ...previous,
      rating: body.rating === undefined ? previous.rating : Number(body.rating),
      content:
        body.content === undefined
          ? previous.content
          : body.content === null
            ? null
            : body.content.trim(),
      images: nextImages,
      // Customer edits are public immediately. Keep an explicitly hidden review hidden
      // until an admin restores it, but never send an edited review back to pending.
      status: previous.status === "hidden" ? "hidden" : "approved",
      updated_at: changed ? new Date().toISOString() : previous.updated_at,
    };
    writeReviews(reviews);
    return response({
      data: withRelations(reviews[index]),
      message:
        reviews[index].status === "hidden"
          ? "Đã cập nhật đánh giá (đánh giá đang bị ẩn bởi quản trị viên)."
          : "Đã cập nhật đánh giá.",
    });
  }

  if (m === "delete" && reviewMatch) {
    const user = requireUser();
    const id = Number(reviewMatch[1]);
    const review = reviews.find((item) => item.id === id);
    if (!review) return fail("Không tìm thấy đánh giá.", 404);
    if (review.user_id !== user.id && !isAdmin) {
      return fail("Bạn chỉ được xóa đánh giá của chính mình.", 403);
    }
    writeReviews(reviews.filter((item) => item.id !== id));
    return response({ message: "Đã xóa đánh giá (demo)." });
  }

  return undefined;
};
