import assert from "node:assert/strict";
import { test } from "node:test";
import { axisTop, countTop, exportName, labelStep, linePoints, longDate, presets, rangeProblem, shopToday, shortDate, shortMoney } from "../services/reportLogic.ts";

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
