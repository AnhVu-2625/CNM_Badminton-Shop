import clock from "../assets/clock.svg";
import type { SalesReport } from "../services/reportApi";
import { heat, percent } from "../services/reportLogic";

const DAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const SLOTS = [
  ["Sáng", "trước 11 giờ"],
  ["Trưa", "11 đến 14 giờ"],
  ["Chiều", "14 đến 18 giờ"],
  ["Tối", "sau 18 giờ"],
];

/** When customers order, by weekday and part of the day, and where the orders go. */
export function RushHours({
  grid,
  delivery: { court, home },
}: {
  grid: number[][];
  delivery: SalesReport["delivery"];
}) {
  const most = Math.max(...grid.flat());
  return (
    <section className="rp-card rp-rush">
      <header>
        <div>
          <h2>Khung giờ vàng đặt hàng</h2>
          <p>Mật độ đơn đặt theo thứ và buổi trong tuần.</p>
        </div>
        <img src={clock} alt="" />
      </header>
      <table>
        <thead>
          <tr>
            <td />
            {DAYS.map((day) => (
              <th key={day} scope="col">
                {day}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.map((row, slot) => (
            <tr key={SLOTS[slot][0]}>
              <th scope="row" title={SLOTS[slot][1]}>
                {SLOTS[slot][0]}
              </th>
              {row.map((count, day) => (
                <td key={DAYS[day]} title={`${SLOTS[slot][0]} ${DAYS[day]}: ${count} đơn`}>
                  <span className={`is-${heat(count, most)}${count && count === most ? " is-peak" : ""}`}>{count}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <dl>
        <div>
          <dt>Giao tại sân</dt>
          <dd>{percent(court, court + home)}</dd>
        </div>
        <div>
          <dt>Nhà riêng</dt>
          <dd>{percent(home, court + home)}</dd>
        </div>
      </dl>
    </section>
  );
}
