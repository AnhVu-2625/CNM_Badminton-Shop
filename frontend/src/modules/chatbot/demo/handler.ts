import type { DemoHandler } from "../../../shared/api/demoTypes";
import { catalog } from "../../catalog/demo/catalog";

const SHOP = {
  name: "Badminton Shop",
  address: "105 đường 3/2, Hải Châu, Đà Nẵng",
  phone: "0345678989",
  email: "support@badminton.local",
  hours: "08:00 - 21:00 (Thứ 2 - Chủ nhật)",
  shipping_note: "Giao hàng toàn quốc, miễn phí cho đơn từ 1.000.000đ.",
};

const STOP_WORDS = new Set([
  "toi", "minh", "ban", "cho", "hoi", "tu", "van", "tim", "giup",
  "mot", "san", "pham", "cau", "long", "con", "hang", "gia", "bao",
  "nhieu", "nao", "loai", "duoi", "tren", "toi", "da", "khoang", "tam",
  "trieu", "tr", "nghin", "ngan", "k", "vot", "giay", "phu", "kien",
  "hang", "hieu", "thuong", "hieu", "danh", "choi", "nguoi", "moi",
  "tot", "nhat", "voi", "va", "hay", "de", "mua", "mot", "doi",
  "vu", "vo", "thoi", "quan", "khong", "lien",
]);

function normalize(value: string): string {
  return value
    .toLocaleLowerCase("vi")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function budgetFrom(text: string): number | null {
  const match = text.toLocaleLowerCase("vi").match(
    /(?:dưới|duoi|tối đa|toi da|<=|<)\s*(\d+(?:[.,]\d+)?)\s*(triệu|tr|nghìn|ngàn|k)?(?=\s|$|[!?.,])/i,
  );
  if (!match) return null;
  const amount = Number(match[1].replace(",", "."));
  const unit = normalize(match[2] ?? "");
  if (!Number.isFinite(amount)) return null;
  if (unit === "trieu" || unit === "tr") return Math.round(amount * 1_000_000);
  if (unit === "nghin" || unit === "ngan" || unit === "k") return Math.round(amount * 1_000);
  return Math.round(amount);
}

function stockOf(product: ReturnType<typeof catalog>[number]): number {
  return product.variants.reduce((total, variant) => {
    const active = (variant as typeof variant & { is_active?: boolean }).is_active !== false;
    return total + (active ? Math.max(0, variant.inventory?.quantity ?? 0) : 0);
  }, 0);
}

function toCard(product: ReturnType<typeof catalog>[number]) {
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    brand: product.brand?.name ?? null,
    category: product.category?.name ?? null,
    price: product.base_price,
    stock: stockOf(product),
    url: `/products/${product.slug}`,
    specs: product.specs ?? null,
  };
}

export const handler: DemoHandler = async ({ method, path, body, response }) => {
  if (method.toLowerCase() !== "post" || path !== "/chatbot/message") return undefined;

  const formBody = typeof FormData !== "undefined" && body instanceof FormData ? body : null;
  const text = String(formBody?.get("message") ?? (body as { message?: string })?.message ?? "").trim();
  const files = formBody?.getAll("attachments[]") ?? [];
  const attachments = files
    .filter((file): file is File => typeof File !== "undefined" && file instanceof File)
    .map((file) => ({
      name: file.name,
      mime: file.type || "application/octet-stream",
      size: file.size,
      kind: file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : "file",
    }));
  const respond = (payload: unknown, status = 200) => {
    const result = payload as { data?: Record<string, unknown> } | null;
    if (attachments.length && result?.data && typeof result.data === "object") {
      return response({ ...result, data: { ...result.data, attachments } }, status);
    }
    return response(payload, status);
  };

  const normalized = normalize(text);
  if (!text && attachments.length) {
    const names = attachments.map((file) => file.name).join(", ");
    return respond({
      data: {
        reply: `Bản demo đã nhận ${attachments.length} tệp (${names}) nhưng chưa phân tích được nội dung. Chạy Backend để AI xử lý ảnh/video và tệp đính kèm.`,
        mode: "rule-based",
        products: [],
        orders: [],
      },
    });
  }
  if (!text) return respond({ message: "Vui lòng nhập câu hỏi." }, 422);

  const supportContact = `${SHOP.phone} · ${SHOP.address}`;

  // String breaks and wrong-size cases need distinct actionable guidance.
  const stringBreak = /\b(dut cuoc|cuoc bi dut|dut day)\b/.test(normalized);
  const wrongSize = /\b(nham size|doi size|sai size|size khong vua)\b/.test(normalized);
  if (stringBreak || wrongSize) {
    const steps = [
      stringBreak
        ? "Nếu vừa đứt cước, hãy cắt phần lưới còn lại đối xứng từ tâm ra ngoài để giảm lực lệch lên khung. Nếu nghi khung nứt/gãy, ngừng chơi, giữ nguyên vợt và chụp ảnh cùng hóa đơn gửi shop kiểm tra."
        : null,
      wrongSize
        ? "Nếu nhận nhầm hoặc cần đổi size, giữ nguyên sản phẩm, hộp và tem; chụp ảnh sản phẩm/nhãn size, chuẩn bị mã đơn rồi liên hệ shop để kiểm tra điều kiện đổi."
        : null,
    ].filter(Boolean).join(" ");
    return respond({
      data: {
        reply: `${steps} Bản demo chưa tra được đơn thật hay xác nhận chính sách đổi; liên hệ shop qua ${supportContact} để được kiểm tra tiếp.`,
        mode: "rule-based",
        products: [],
        orders: [],
      },
    });
  }

  // Handle common order/service problems without inventing order status or promising refunds.
  if (/\b(giao tre|giao cham|giao sai|giao nham|thieu hang|hang loi|hang bi loi|san pham loi|san pham bi loi|bi hu|hu hong|bi vo|vo khung|vo nat|gay khung|tray xuoc|xay xat|doi tra|hoan tien|khieu nai)\b/.test(normalized)) {
    const nextStep = /\b(giao tre|giao cham|giao sai|giao nham|thieu hang)\b/.test(normalized)
      ? "Bạn chuẩn bị mã đơn và mô tả kiện hàng/sản phẩm nhận được để shop kiểm tra."
      : /\b(hang loi|hang bi loi|san pham loi|san pham bi loi|bi hu|hu hong|bi vo|vo khung|vo nat|gay khung|tray xuoc|xay xat)\b/.test(normalized)
        ? "Bạn giữ lại sản phẩm và bao bì, chụp ảnh/video tình trạng cùng mã đơn để shop kiểm tra."
        : "Điều kiện đổi trả phụ thuộc tình trạng sản phẩm và hóa đơn; shop cần kiểm tra trước khi xác nhận hướng xử lý.";
    return respond({
      data: {
        reply: `Mình hiểu việc này gây bất tiện. ${nextStep} Bản demo chưa truy cập đơn hàng thật; bạn liên hệ shop qua ${supportContact}. Mình không thể xác nhận hoàn tiền/đổi mới khi chưa kiểm tra chính sách và đơn.`,
        mode: "rule-based",
        products: [],
        orders: [],
      },
    });
  }

  if (/\b(thanh toan loi|thanh toan bi loi|bi loi thanh toan|khong thanh toan duoc|loi thanh toan|chuyen khoan loi|thanh toan treo)\b/.test(normalized)) {
    return respond({
      data: {
        reply: `Mình hiểu giao dịch bị vướng. Bạn kiểm tra trạng thái trong ứng dụng ngân hàng/cổng thanh toán, giữ mã giao dịch và mã đơn rồi liên hệ ${supportContact}. Đừng gửi mật khẩu, mã OTP hoặc toàn bộ thông tin thẻ trong khung chat; bản demo không xác minh được giao dịch.`,
        mode: "rule-based",
        products: [],
        orders: [],
      },
    });
  }

  if (/\b(chon size|size giay|co giay|chan \d|chan dai|doi size giay)\b/.test(normalized)) {
    return respond({
      data: {
        reply: "Cỡ giày có thể khác giữa hãng và từng mẫu. Bạn đo chiều dài bàn chân, cho mình biết hãng/mã giày và đối chiếu bảng size của đúng mẫu; đừng chỉ đổi từ size giày thường sang một con số cố định. Nếu gửi ảnh, hãy che thông tin cá nhân. Bản demo có thể hiển thị dải size được lưu trong thông số sản phẩm.",
        mode: "rule-based",
        products: [],
        orders: [],
      },
    });
  }

  if (/\b(mo shop|mo cua hang|kinh doanh shop|bat dau kinh doanh|nhap hang ban)\b/.test(normalized)) {
    return respond({
      data: {
        reply: "Nếu bạn đang tìm hiểu mở shop cầu lông, nên bắt đầu bằng việc xác định khách chính và tầm giá; nhập thử các nhóm thiết yếu (vợt, giày, cước, quấn cán, cầu), kiểm tra nguồn gốc/nhà cung cấp, theo dõi SKU–giá vốn–tồn kho và công khai rõ chính sách đổi trả. Tránh ôm nhiều mẫu/size trước khi có dữ liệu bán; các quyết định vốn và pháp lý nên hỏi đơn vị chuyên môn tại địa phương.",
        mode: "rule-based",
        products: [],
        orders: [],
      },
    });
  }

  if (/\b(bao hanh|bao hanh vot|vot bi nut|gay khung)\b/.test(normalized)) {
    return respond({
      data: {
        reply: `Mình hiểu bạn muốn kiểm tra bảo hành vợt. Bạn giữ hóa đơn, mã/model vợt và chụp rõ vị trí hư hỏng; shop cần kiểm tra tình trạng thực tế và điều kiện của hãng trước khi kết luận. Va đập, dùng sai mức căng hoặc hao mòn có thể ảnh hưởng điều kiện bảo hành, nên mình chưa thể hứa đổi mới/hoàn tiền. Bạn liên hệ ${supportContact} để được hướng dẫn tiếp.`,
        mode: "rule-based",
        products: [],
        orders: [],
      },
    });
  }

  if (/\b(cang cuoc|bao nhieu kg|bao nhieu lbs|giu vot|bao quan vot|bao quan giay|cham soc vot)\b/.test(normalized)) {
    return respond({
      data: {
        reply: "Mức căng cước và cách bảo quản phụ thuộc mẫu vợt, giới hạn nhà sản xuất, lực cổ tay và tần suất chơi. Đừng vượt mức căng tối đa ghi cho đúng mẫu; nếu mới chơi hoặc cổ tay yếu, hỏi thợ căng vợt để chọn mức phù hợp thay vì tự tăng lực. Cho mình mã vợt để tra thông số cụ thể nhé.",
        mode: "rule-based",
        products: [],
        orders: [],
      },
    });
  }

  // Demo mode has no personal-order backend. Never invent or expose order data.
  if (/\b(don|order|ord)\b/.test(normalized)) {
    return respond({
      data: {
        reply: "Bản demo chưa kết nối dữ liệu đơn hàng cá nhân. Để tra cứu đơn thật, hãy chạy Backend và đăng nhập tài khoản của bạn.",
        mode: "rule-based",
        products: [],
        orders: [],
      },
    });
  }

  if (/\b(dia chi|so dien thoai|hotline|gio mo cua|mo cua|giao hang|cua hang)\b/.test(normalized)) {
    const reply = /\b(gio mo cua|mo cua)\b/.test(normalized)
      ? `Giờ mở cửa ${SHOP.hours}.`
      : /\b(dia chi|hotline|so dien thoai)\b/.test(normalized)
        ? `Bạn liên hệ ${SHOP.name} tại ${SHOP.address}, số ${SHOP.phone}.`
        : `Thông tin cửa hàng: ${SHOP.address}; ${SHOP.phone}; ${SHOP.hours}. ${SHOP.shipping_note}`;
    return respond({ data: { reply, mode: "rule-based", products: [], orders: [] } });
  }

  const all = catalog().filter((product) => product.status === "active");
  const brand = ["yonex", "victor", "lining", "li ning", "mizuno"].find((name) => normalized.includes(normalize(name)));
  const asksBag = /\b(tui vot|balo|tui dung vot)\b/.test(normalized);
  const category = /\b(giay|shoe)\b/.test(normalized)
    ? "giay"
    : asksBag
      ? "tui vot"
      : /\b(vot|racket)\b/.test(normalized)
      ? "vot"
      : /\b(cuoc|phu kien|balo|tui)\b/.test(normalized)
        ? "phu kien"
        : null;
  const budget = budgetFrom(text);
  const asksInStock = /\b(con hang|san hang|co hang|tinh trang hang)\b/.test(normalized);
  const asksBeginner = /\b(nguoi moi|moi choi|de lam quen|de choi|co tay yeu)\b/.test(normalized);
  const asksAttack = /\b(tan cong|smash|dap manh)\b/.test(normalized);
  const conditionWords = new Set([
    ...STOP_WORDS,
    "yonex", "victor", "lining", "li", "ning", "mizuno", "duoi", "toi", "da",
    "trieu", "tr", "nghin", "ngan", "k", "con", "hang", "san", "co",
    "tinh", "trang", "nguoi", "moi", "choi", "tan", "cong", "smash", "dap",
    "manh", "gia", "vot", "giay", "cau", "long", "phu", "kien", "tui", "balo",
    "so", "sanh", "khac", "nhau", "pro", "yeu", "thong", "nao", "nhu", "the",
    "vu", "vo", "thoi", "quan", "khong", "lien",
  ]);
  const queryTerms = normalized.split(/\s+/).filter((term) => term.length >= 3 && !conditionWords.has(term) && !/^\d+$/.test(term));
  if (!brand && !category && budget === null && !asksInStock && !asksBeginner && !asksAttack && queryTerms.length === 0) {
    return respond({
      data: {
        reply: "Mình là trợ lý demo của shop cầu lông, có thể giúp tư vấn vợt/giày/phụ kiện, ngân sách, bảo hành hoặc tình huống đơn hàng. Bạn nói rõ sản phẩm hay vấn đề đang gặp nhé.",
        mode: "rule-based",
        products: [],
        orders: [],
      },
    });
  }
  const knownProductTerms = new Set(
    all.flatMap((product) => [product.name, product.slug, product.sku])
      .flatMap((value) => normalize(value ?? "").split(/\s+/))
      .filter((term) => term.length >= 3 && !conditionWords.has(term)),
  );
  const modelTerms = queryTerms.filter((term) => knownProductTerms.has(term));
  const asksCompare = /\b(so sanh|compare|khac nhau)\b/.test(normalized);

  let products = all.filter((product) => {
    const brandText = normalize(product.brand?.name ?? "");
    const categoryText = normalize(product.category?.name ?? "");
    const specsText = normalize(Object.values(product.specs ?? {}).join(" "));
    const description = normalize(`${product.name} ${product.short_description ?? ""} ${product.description ?? ""} ${specsText}`);
    if (brand && !brandText.replace(/\s/g, "").includes(normalize(brand).replace(/\s/g, ""))) return false;
    if (category === "giay" && categoryText !== "giay cau long") return false;
    if (category === "vot" && categoryText !== "vot cau long") return false;
    if (category === "tui vot" && categoryText !== "balo tui vot") return false;
    if (category === "phu kien" && categoryText !== "phu kien") return false;
    if (budget !== null && product.base_price > budget) return false;
    if (asksInStock && stockOf(product) <= 0) return false;
    if (asksBeginner && !/(de lam quen|de choi|nguoi moi)/.test(description)) return false;
    if (asksAttack && !/(tan cong|smash|dap|dau nang)/.test(description)) return false;
    return modelTerms.length === 0 || (asksCompare
      ? modelTerms.some((term) => description.includes(term))
      : modelTerms.every((term) => description.includes(term)));
  });

  if (products.length === 0 && (brand || category || budget !== null || asksBeginner || asksAttack || asksInStock || queryTerms.length > 0)) {
    const filters = [brand, category === "giay" ? "giày" : category === "vot" ? "vợt" : category === "tui vot" ? "túi vợt" : category, budget !== null ? `giá dưới ${budget.toLocaleString("vi-VN")}đ` : null].filter(Boolean).join(", ");
    return respond({ data: { reply: `Mình chưa tìm thấy sản phẩm demo phù hợp${filters ? ` với ${filters}` : " với từ khóa này"}. Bạn thử nới mức giá hoặc đổi tên sản phẩm nhé.`, mode: "rule-based", products: [], orders: [] } });
  }

  products = products.slice(0, 5);
  const cards = products.map(toCard);
  const reply = cards.length
    ? asksBeginner
      ? `Người mới hoặc cổ tay yếu thường nên thử vợt dễ vung, thân dẻo/trung bình và không căng cước quá cao; cảm giác cầm thực tế vẫn quan trọng. Mình lọc được ${cards.length} mẫu trong dữ liệu demo bên dưới để bạn đối chiếu thông số.`
      : asksAttack
        ? `Nếu thiên tấn công, có thể cân nhắc vợt hơi nặng đầu và thân cứng khi lực cổ tay đủ; nếu chưa quen thì thử trực tiếp trước. Mình tìm được ${cards.length} mẫu theo dữ liệu demo bên dưới.`
        : asksCompare
          ? `Mình tìm được ${cards.length} mẫu bạn muốn so sánh. Mình hiển thị thông số và dữ liệu sản phẩm demo bên dưới; chọn mẫu hợp tay còn tùy lực cổ tay và lối chơi.`
          : `Mình tìm được ${cards.length} sản phẩm phù hợp trong dữ liệu demo. Mình gửi giá, tồn kho và thông số đang có bên dưới để bạn xem nhé.`
    : "Mình có thể tìm sản phẩm theo tên, hãng, loại, tầm giá hoặc thông số. Bạn thử hỏi như: “Vợt Yonex dưới 4,5 triệu” nhé.";
  return respond({ data: { reply, mode: "rule-based", products: cards, orders: [] } });
};
