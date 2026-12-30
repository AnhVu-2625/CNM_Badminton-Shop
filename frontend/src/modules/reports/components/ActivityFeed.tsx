import { Link } from "react-router-dom";
import history from "../assets/dash-history.svg";
import type { Activity } from "../services/reportApi";
import { activityText, clock } from "../services/reportLogic";

export function ActivityFeed({ entries }: { entries: Activity[] }) {
  return (
    <section className="rp-card rp-feed">
      <header>
        <div>
          <h2>Nhật ký hoạt động cửa hàng</h2>
          <p>Đơn hàng, kho và duyệt sản phẩm, tự cập nhật mỗi phút.</p>
        </div>
        <img src={history} alt="" />
      </header>
      {!entries.length && <p className="rp-empty">Chưa có hoạt động nào.</p>}
      <ol>
        {entries.map((entry, i) => {
          const [before, after] = activityText(entry);
          return (
            <li key={`${entry.at}-${entry.action}-${i}`}>
              <time dateTime={entry.at}>{clock(entry.at)}</time>
              <p>
                {before}{" "}
                {entry.order ? <Link to={`/admin/orders/${entry.order.id}`}>{entry.order.code}</Link> : entry.subject}
                {after}
                {entry.note && <small>{entry.note}</small>}
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
