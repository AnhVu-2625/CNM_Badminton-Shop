import assert from "node:assert/strict";
import { test } from "node:test";
import { activityText, axisTop, change, clock, countTop, exportName, heat, itemsText, labelStep, leadersOf, linePoints, longDate, percent, presets, rangeProblem, shopToday, shortDate, shortMoney, signedPercent, stockBadge, waitText } from "../services/reportLogic.ts";
import { deliveryText } from "../../orders/services/orderLogic.ts";

const ranges = (today) => Object.fromEntries(presets(today).map((p) => [p.label, p.range]));

test("today is the day in Vietnam, not on the device", () => {
  assert.equal(shopToday(new Date("2026-12-20T16:59:59Z")), "2026-12-20");
  assert.equal(shopToday(new Date("2026-12-20T17:00:00Z")), "2026-12-21");
});
test("presets include both ends and cross months and years", () => {
  assert.deepEqual(ranges("2026-12-21")["7 ngày"], { from: "2026-12-15", to: "2026-12-21" });
  assert.deepEqual(ranges("2027-01-05")["Tháng trước"], { from: "2026-12-01", to: "2026-12-31" });
  assert.deepEqual(ranges("2028-03-31")["Tháng trước"], { from: "2028-02-01", to: "2028-02-29" });
  assert.deepEqual(ranges("2027-01-05")["30 ngày"], { from: "2026-12-07", to: "2027-01-05" });
});
test("the quarter starts on its first month", () => {
  assert.deepEqual(ranges("2026-12-21")["Quý 4/2026"], { from: "2026-10-01", to: "2026-12-21" });
  assert.deepEqual(ranges("2027-03-31")["Quý 1/2027"], { from: "2027-01-01", to: "2027-03-31" });
});
test("growth is signed, and absent when there is nothing to compare with", () => {
  assert.equal(change(5, 0), null);
  assert.deepEqual([change(1142, 1000), change(50, 100), 0].map(signedPercent), ["+14,2%", "−50%", "0%"]);
  assert.deepEqual([percent(1, 3), percent(0, 0)], ["33%", "0%"]);
});
test("heat has an empty shade and three levels", () => {
  assert.deepEqual([0, 1, 3, 5, 9].map((n) => heat(n, 9)), [0, 1, 1, 2, 3]);
  assert.equal(heat(0, 0), 0);
});
test("the leaders of a group keep their order and stop at four", () => {
  const leaders = [..."gogogo"].map((letter, id) => ({ id, group: letter === "g" ? "gear" : "other" }));
  assert.deepEqual(leadersOf(leaders, "all").map((l) => l.id), [0, 1, 2, 3]);
  assert.deepEqual(leadersOf(leaders, "other").map((l) => l.id), [1, 3, 5]);
});
test("the stock badge warns when any variant needs restocking", () => {
  const text = (sellable, variants, low) => stockBadge({ sellable, variants, low }).text;
  assert.deepEqual([text(48, 1, 0), text(4, 1, 1), text(27, 3, 1), text(0, 1, 1), stockBadge(null).text], ["Còn 48", "Sắp hết (4)", "1 loại sắp hết", "Hết hàng", "Ngừng bán"]);
});
test("every preset is a range the API accepts, even in a leap year", () => {
  for (const { range } of presets("2028-12-31")) assert.equal(rangeProblem(range), null);
});
test("wrong ranges are explained", () => {
  assert.match(rangeProblem({ from: "", to: "2026-12-21" }), /đủ ngày/);
  assert.match(rangeProblem({ from: "2026-12-22", to: "2026-12-21" }), /kết thúc/);
  assert.equal(rangeProblem({ from: "2025-12-21", to: "2026-12-21" }), null); // 366 days
  assert.match(rangeProblem({ from: "2025-12-20", to: "2026-12-21" }), /366/);
});
test("dates and amounts are written the Vietnamese way", () => {
  assert.deepEqual([longDate("2026-12-01"), longDate("2026-12"), shortDate("2026-12-01"), shortDate("2026-12")], ["01/12/2026", "12/2026", "01/12", "12/26"]);
  assert.deepEqual([0, 500, 30000, 4690000, 1.25e9].map(shortMoney), ["0", "500", "30 k", "4,7 tr", "1,3 tỷ"]);
});
test("the axis ends on a round number and never cuts a bar", () => {
  assert.deepEqual([0, 1, 4690000, 5000000, 5000001].map(axisTop), [0, 1, 5000000, 5000000, 10000000]);
});
test("labels thin out instead of overlapping", () => {
  assert.deepEqual([labelStep(7, 10), labelStep(30, 10), labelStep(31, 10)], [1, 3, 4]);
});
test("the file name says what it holds and for which days", () => {
  assert.equal(exportName("stock", { from: "2026-12-01", to: "2026-12-21" }), "ton-kho_2026-12-01_2026-12-21.csv");
});
test("an order axis only shows whole numbers, also at its middle line", () => {
  for (const [max, top] of [[0, 0], [1, 2], [3, 4], [8, 8], [9, 10]]) assert.equal(countTop(max), top);
});
test("the revenue line spans the box, with the best day at the top", () => {
  assert.deepEqual(linePoints([0, 50, 100], 200, 40), [[0, 40], [100, 20], [200, 0]]);
  assert.deepEqual(linePoints([5], 200, 40), [[0, 0], [200, 0]]);
});
test("an order row names the first product, counts the rest and says where it goes", () => {
  const line = (product_name, quantity) => ({ product_name, quantity });
  assert.equal(itemsText([line("Astrox 88D", 1)]), "Astrox 88D");
  assert.equal(itemsText([line("AS-30", 3), line("AC102", 2), line("BG65", 1)]), "AS-30 x3 và 3 sản phẩm khác");
  assert.equal(deliveryText({ line1: "Kỳ Hòa", line2: "Sân cầu lông", city: "TP. HCM" }), "Giao tại sân Kỳ Hòa");
  assert.equal(deliveryText({ line1: "12 Lê Lợi", city: "Huế" }), "Giao tới Huế");
  assert.equal(deliveryText(null), "");
});
test("waiting time and activity time use the largest useful unit and shop time", () => {
  const now = Date.parse("2026-12-21T05:00:00Z");
  assert.deepEqual(["2026-12-21T05:00:30Z", "2026-12-21T04:15:00Z", "2026-12-21T02:30:00Z", "2026-12-19T04:00:00Z"].map((at) => waitText(at, now)), ["1 phút", "45 phút", "2 giờ", "2 ngày"]);
  assert.equal(clock("2026-12-20T17:05:00Z", new Date(now)), "00:05");
  assert.equal(clock("2026-12-20T16:55:00Z", new Date(now)), "20/12");
});
test("activity reads as a sentence, also for jobs without a person and unknown actions", () => {
  assert.deepEqual(activityText({ type: "order", action: "confirmed", actor: "Lan", quantity: null }), ["Lan đã duyệt đơn", "."]);
  assert.deepEqual(activityText({ type: "order", action: "cancelled", actor: null, quantity: null }), ["Hệ thống đã hủy đơn", "."]);
  assert.deepEqual(activityText({ type: "stock", action: "import", actor: "Lan", quantity: 20 }), ["Lan đã nhập kho", ": +20."]);
  assert.deepEqual(activityText({ type: "stock", action: "adjust", actor: "Lan", quantity: -3 }), ["Lan đã điều chỉnh tồn", ": −3."]);
  assert.deepEqual(activityText({ type: "order", action: "future", actor: "Lan", quantity: null }), ["Lan đã cập nhật", "."]);
});
