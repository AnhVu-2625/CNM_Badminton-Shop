import type { FormEvent } from "react";

export const PASSWORD_REQUIREMENTS =
  "Mật khẩu cần từ 8 đến 128 ký tự, gồm chữ thường, chữ in hoa, số và ký tự đặc biệt (ví dụ: ! @ # $).";

export function strongPasswordError(password: string): string {
  if (!password.trim()) return "Mật khẩu không được để trống.";
  const missing: string[] = [];
  if (Array.from(password).length < 8) missing.push("ít nhất 8 ký tự");
  if (Array.from(password).length > 128) return "Mật khẩu không được vượt quá 128 ký tự.";
  if (!/\p{Ll}/u.test(password)) missing.push("chữ thường");
  if (!/\p{Lu}/u.test(password)) missing.push("chữ in hoa");
  if (!/\p{N}/u.test(password)) missing.push("chữ số");
  if (!/[\p{P}\p{S}]/u.test(password)) missing.push("ký tự đặc biệt");
  return missing.length ? `Mật khẩu phải có ${missing.join(", ")}.` : "";
}

export function emailValidationError(email: string): string {
  if (!email.trim()) return "Email không được để trống.";
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? "" : "Email không đúng định dạng.";
}

export function passwordConfirmationError(password: string, confirmation: string): string {
  const error = strongPasswordError(password);
  if (error) return error;
  if (!confirmation) return "Xác nhận mật khẩu không được để trống.";
  return password === confirmation ? "" : "Xác nhận mật khẩu không khớp.";
}

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
export function formValidationError(event: FormEvent<HTMLFormElement>): string {
  const field = event.target as Field;
  const label = field.labels?.[0]?.textContent?.trim() || field.getAttribute("aria-label") || "Trường này";
  let message = `${label} không hợp lệ.`;
  if (field.validity.valueMissing) message = `${label} không được để trống.`;
  else if (field.validity.typeMismatch) message = "Email không đúng định dạng.";
  else if (field.validity.tooShort) message = `${label} phải có ít nhất ${(field as HTMLInputElement).minLength} ký tự.`;
  else if (field.validity.tooLong) message = `${label} không được vượt quá ${(field as HTMLInputElement).maxLength} ký tự.`;
  else if (field.validity.patternMismatch) message = `${label} không đúng định dạng.`;
  field.setCustomValidity(message);
  return message;
}

export function clearFormValidationError(event: FormEvent<HTMLFormElement>): void {
  const field = event.target as Field;
  if (typeof field.setCustomValidity === "function") field.setCustomValidity("");
}
