import type { SavedAddress } from "../services/cartApi";
import type { DeliveryForm, FieldErrors } from "../services/cartLogic";

/** The 34 provinces and cities in use since 01/07/2025; only suggestions, any text is accepted. */
const CITIES = [
  "TP. Hồ Chí Minh",
  "Hà Nội",
  "Đà Nẵng",
  "Cần Thơ",
  "Hải Phòng",
  "Huế",
  "An Giang",
  "Bắc Ninh",
  "Cà Mau",
  "Cao Bằng",
  "Đắk Lắk",
  "Điện Biên",
  "Đồng Nai",
  "Đồng Tháp",
  "Gia Lai",
  "Hà Tĩnh",
  "Hưng Yên",
  "Khánh Hòa",
  "Lai Châu",
  "Lạng Sơn",
  "Lào Cai",
  "Lâm Đồng",
  "Nghệ An",
  "Ninh Bình",
  "Phú Thọ",
  "Quảng Ngãi",
  "Quảng Ninh",
  "Quảng Trị",
  "Sơn La",
  "Tây Ninh",
  "Thái Nguyên",
  "Thanh Hóa",
  "Tuyên Quang",
  "Vĩnh Long",
];

type FieldProps = {
  name: keyof DeliveryForm;
  label: string;
  form: DeliveryForm;
  errors: FieldErrors;
  onChange: (name: keyof DeliveryForm, value: string) => void;
  wide?: boolean;
  type?: string;
  autoComplete?: string;
  list?: string;
  placeholder?: string;
};

function Field({ name, label, form, errors, onChange, wide, ...input }: FieldProps) {
  const id = `checkout-${name}`;
  return (
    <div className={wide ? "cc-field is-wide" : "cc-field"}>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input
        {...input}
        id={id}
        className="input"
        value={form[name]}
        aria-invalid={!!errors[name]}
        aria-describedby={errors[name] ? `${id}-error` : undefined}
        onChange={(e) => onChange(name, e.target.value)}
      />
      {errors[name] && (
        <em id={`${id}-error`} className="cc-problem">
          {errors[name]}
        </em>
      )}
    </div>
  );
}

type Props = Pick<FieldProps, "form" | "errors" | "onChange"> & {
  addresses: SavedAddress[];
  /** The saved address the form currently equals. */
  savedId: number | null;
  onPick: (address: SavedAddress | null) => void;
  save: boolean;
  onSave: (save: boolean) => void;
};

export function DeliveryFields({ addresses, savedId, onPick, save, onSave, ...field }: Props) {
  return (
    <div className="cc-fields">
      {addresses.length > 0 && (
        <div className="cc-field is-wide">
          <label className="label" htmlFor="checkout-saved">
            Địa chỉ đã lưu
          </label>
          <select
            id="checkout-saved"
            className="input"
            value={savedId ?? ""}
            onChange={(e) => onPick(addresses.find((a) => a.id === Number(e.target.value)) ?? null)}
          >
            {addresses.map((a) => (
              <option key={a.id} value={a.id}>
                {[a.receiver_name, a.line1, a.line2, a.ward, a.district, a.city].filter(Boolean).join(", ")}
              </option>
            ))}
            <option value="">Địa chỉ mới</option>
          </select>
        </div>
      )}
      <Field {...field} name="customer_name" label="Họ và tên người nhận" autoComplete="name" />
      <Field {...field} name="customer_phone" label="Số điện thoại" type="tel" autoComplete="tel" />
      <Field
        {...field}
        name="line1"
        label="Địa chỉ giao hàng chi tiết"
        placeholder="Số nhà, tên đường"
        autoComplete="address-line1"
        wide
      />
      <Field {...field} name="ward" label="Phường/xã (nếu có)" autoComplete="address-level3" />
      <Field {...field} name="city" label="Tỉnh/thành phố" autoComplete="address-level1" list="checkout-cities" />
      <datalist id="checkout-cities">
        {CITIES.map((city) => (
          <option key={city} value={city} />
        ))}
      </datalist>
      {savedId === null && (
        <label className="cc-check">
          <input type="checkbox" checked={save} onChange={(e) => onSave(e.target.checked)} />
          Lưu địa chỉ này cho lần sau
        </label>
      )}
    </div>
  );
}
