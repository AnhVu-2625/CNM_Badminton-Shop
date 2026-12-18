export const money = (n: number) =>
  Number(n || 0).toLocaleString("vi-VN") + "₫";
