import test from "node:test";
import assert from "node:assert/strict";
import { strongPasswordError, emailValidationError, passwordConfirmationError, formValidationError } from "../services/validation.ts";

test("password policy rejects blank, short, missing character classes and overlong passwords", () => {
  for (const value of ["", "   ", "Aa1!aaa", "PASSWORD1!", "password1!", "Password!", "Password1", "Password1 ", "a".repeat(129)+"A1!"]) {
    assert.notEqual(strongPasswordError(value), "");
  }
});
test("valid eight-character and Unicode passwords satisfy the shared policy", () => {
  assert.equal(strongPasswordError("Abcde1!x"), "");
  assert.equal(strongPasswordError("Đabcde1!"), "");
});
test("password confirmation is required and must match", () => {
  assert.match(passwordConfirmationError("Abcde1!x", ""), /không được để trống/);
  assert.match(passwordConfirmationError("Abcde1!x", "Different1!"), /không khớp/);
  assert.equal(passwordConfirmationError("Abcde1!x", "Abcde1!x"), "");
});
test("invalid required fields and malformed emails report Vietnamese messages", () => {
  let message = "";
  const field = {labels:[{textContent:"Email"}],getAttribute:()=>null,validity:{valueMissing:true},setCustomValidity:(value)=>{message=value;}};
  assert.match(formValidationError({target:field}), /Email không được để trống/);
  assert.equal(message, "Email không được để trống.");
  field.validity = {typeMismatch:true};
  assert.equal(formValidationError({target:field}), "Email không đúng định dạng.");
});

test("forgot-password requires a nonempty and well-formed email before requesting OTP", () => {
  assert.match(emailValidationError("   "), /không được để trống/);
  assert.match(emailValidationError("not-an-email"), /không đúng định dạng/);
  assert.equal(emailValidationError("customer@example.test"), "");
});
